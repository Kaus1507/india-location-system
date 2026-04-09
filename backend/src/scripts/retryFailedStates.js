const fs = require('fs');
const path = require('path');
const xlsx = require('xlsx');
const prisma = require('../db');

const DATA_DIR = path.resolve(__dirname, '../../../dataset');

// Only retry these failed files
const RETRY_FILES = [
  'Rdir_2011_21_ODISHA.xls',
  'Rdir_2011_23_MADHYA_PRADESH.xls',
  'Rdir_2011_28_ANDHRA_PRADESH.xls'
];

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function upsertWithRetry(fn, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i === retries - 1) throw e;
      console.log(`  ⏳ Connection dropped, retrying in 3s... (attempt ${i + 2}/${retries})`);
      await sleep(3000);
      // Reconnect prisma
      await prisma.$connect();
    }
  }
}

async function seedFile(file) {
  console.log(`\n\n[RETRY PROCESSING] ${file}`);
  const start = Date.now();

  const filePath = path.join(DATA_DIR, file);
  if (!fs.existsSync(filePath)) {
    console.log(`❌ File not found: ${filePath}`);
    return;
  }

  const workbook = xlsx.readFile(filePath);
  const sheetName = workbook.SheetNames[0];
  const rawData = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName]);

  console.log(`Rows loaded into memory: ${rawData.length}`);

  // Debug: print first row's keys to find actual column names
  if (rawData.length > 0) {
    console.log('Column headers found:', Object.keys(rawData[0]));
  }

  // Ensure base country
  const india = await prisma.country.upsert({
    where: { code: 'IN' },
    update: {},
    create: { name: 'India', code: 'IN' }
  });

  let stateCache = {};
  let districtCache = {};
  let subDistrictCache = {};
  let villagesToInsert = [];

  for (const row of rawData) {
    const rowData = {};
    for (const [key, val] of Object.entries(row)) {
      rowData[key.trim()] = val;
    }

    // Try multiple possible column name variations
    const stcCode = String(rowData['MDDS STC'] || rowData['MDDS_STC'] || rowData['State Code'] || '').padStart(2, '0');
    const stateName = String(rowData['STATE NAME'] || rowData['STATE_NAME'] || rowData['State Name'] || '').trim();
    const dtCode = String(rowData['MDDS DTC'] || rowData['MDDS_DTC'] || rowData['District Code'] || '').padStart(3, '0');
    const districtName = String(rowData['DISTRICT NAME'] || rowData['DISTRICT_NAME'] || rowData['District Name'] || '').trim();
    const subDtCode = String(rowData['MDDS Sub_DT'] || rowData['MDDS_Sub_DT'] || rowData['Sub-District Code'] || rowData['Sub District Code'] || '').padStart(5, '0');
    const subDistrictName = String(rowData['SUB-DISTRICT NAME'] || rowData['SUB_DISTRICT_NAME'] || rowData['Sub-District Name'] || rowData['Sub District Name'] || '').trim();
    const plcnCode = String(rowData['MDDS PLCN'] || rowData['MDDS_PLCN'] || rowData['Place Code'] || rowData['Village Code'] || '').padStart(6, '0');
    const villageName = String(rowData['Area Name'] || rowData['Area_Name'] || rowData['Village Name'] || rowData['Place Name'] || '').trim();

    if (!stcCode || !villageName || stcCode === '00' || !plcnCode || plcnCode === '000000') continue;

    if (!stateCache[stcCode]) stateCache[stcCode] = { name: stateName };
    if (!districtCache[dtCode]) districtCache[dtCode] = { name: districtName, stc: stcCode };
    if (!subDistrictCache[subDtCode]) subDistrictCache[subDtCode] = { name: subDistrictName, dt: dtCode };

    villagesToInsert.push({ name: villageName, code: plcnCode, subDtCode: subDtCode });
  }

  console.log(`Parsed: ${Object.keys(stateCache).length} states, ${Object.keys(districtCache).length} districts, ${Object.keys(subDistrictCache).length} sub-districts, ${villagesToInsert.length} villages`);

  // Upsert States
  console.log('- Upserting States...');
  for (const [code, meta] of Object.entries(stateCache)) {
    const dbState = await upsertWithRetry(() => prisma.state.upsert({
      where: { code },
      update: {},
      create: { name: meta.name, code, country_id: india.id }
    }));
    stateCache[code].id = dbState.id;
  }

  // Upsert Districts
  console.log(`- Upserting ${Object.keys(districtCache).length} Districts...`);
  for (const [code, meta] of Object.entries(districtCache)) {
    const stateId = stateCache[meta.stc]?.id;
    if (!stateId) { console.log(`  ⚠️ Skipping district ${code} - no state match`); continue; }
    const dbDist = await upsertWithRetry(() => prisma.district.upsert({
      where: { code },
      update: {},
      create: { name: meta.name, code, state_id: stateId }
    }));
    districtCache[code].id = dbDist.id;
  }

  // Upsert Sub-Districts IN SMALL BATCHES with reconnection logic
  const subEntries = Object.entries(subDistrictCache);
  console.log(`- Upserting ${subEntries.length} Sub-Districts (with retry protection)...`);
  let subCount = 0;
  for (const [code, meta] of subEntries) {
    const distId = districtCache[meta.dt]?.id;
    if (!distId) { console.log(`  ⚠️ Skipping sub-district ${code} - no district match`); continue; }
    
    const dbSub = await upsertWithRetry(() => prisma.sub_district.upsert({
      where: { code },
      update: {},
      create: { name: meta.name, code, district_id: distId }
    }));
    subDistrictCache[code].id = dbSub.id;
    subCount++;

    // Brief pause every 100 upserts to avoid overwhelming the serverless DB
    if (subCount % 100 === 0) {
      process.stdout.write(`\r  Sub-districts processed: ${subCount}/${subEntries.length}`);
      await sleep(500);
    }
  }
  console.log(`\n  Sub-districts done: ${subCount}`);

  // Batch insert villages
  const mappedVillages = villagesToInsert
    .filter(v => subDistrictCache[v.subDtCode]?.id)
    .map(v => ({
      name: v.name,
      code: v.code,
      sub_district_id: subDistrictCache[v.subDtCode].id
    }));

  console.log(`- Batch inserting ${mappedVillages.length} Villages...`);
  const BATCH = 1000; // Smaller batches for reliability
  for (let i = 0; i < mappedVillages.length; i += BATCH) {
    const chunk = mappedVillages.slice(i, i + BATCH);
    await upsertWithRetry(() => prisma.village.createMany({ data: chunk, skipDuplicates: true }));
    process.stdout.write(`\r  Inserted: ${Math.min(i + BATCH, mappedVillages.length)} / ${mappedVillages.length}`);
  }

  console.log(`\n✅ ${file} completed in ${((Date.now() - start) / 1000).toFixed(2)}s`);
}

async function main() {
  console.log('🔄 RETRY IMPORT: Processing failed states...\n');
  
  for (const file of RETRY_FILES) {
    try {
      await seedFile(file);
    } catch(e) {
      console.error(`\n❌ FAILED AGAIN for ${file}:`, e.message);
    }
  }

  console.log('\n\n🚀 RETRY COMPLETE!');
}

main()
  .catch(e => console.error(e))
  .finally(() => prisma.$disconnect());
