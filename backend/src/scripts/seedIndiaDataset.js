const fs = require('fs');
const path = require('path');
const xlsx = require('xlsx');
const prisma = require('../db');

const DATA_DIR = path.resolve(__dirname, '../../../dataset');
const MAX_BATCH_SIZE = 2000;

async function seed() {
  console.log('Starting Master Dataset Importer...');

  const files = fs.readdirSync(DATA_DIR).filter(f => f.endsWith('.xls') || f.endsWith('.ods'));
  console.log(`Found ${files.length} dataset files.`);

  // Upsert base country
  const india = await prisma.country.upsert({
    where: { code: 'IN' },
    update: {},
    create: { name: 'India', code: 'IN' }
  });

  for (const file of files) {
    console.log(`\n\n[PROCESSING] ${file}`);
    const start = Date.now();
    const workbook = xlsx.readFile(path.join(DATA_DIR, file));
    const sheetName = workbook.SheetNames[0];
    const rawData = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName]);

    console.log(`Rows loaded into memory: ${rawData.length}`);

    // In-Memory cache for unique constraint mappings to avoid slow lookup
    let stateCache = {};
    let districtCache = {};
    let subDistrictCache = {};

    let villagesToInsert = [];

    // Stage 1: Mine precise hierarchy structures into memory
    for (const row of rawData) {
      // Normalize headers just in case of trailing spaces
      const rowData = {};
      for (const [key, val] of Object.entries(row)) {
        rowData[key.trim()] = val;
      }

      const stcCode = String(rowData['MDDS STC'] || '').padStart(2, '0');
      const stateName = String(rowData['STATE NAME'] || '').trim();
      const dtCode = String(rowData['MDDS DTC'] || '').padStart(3, '0');
      const districtName = String(rowData['DISTRICT NAME'] || '').trim();
      const subDtCode = String(rowData['MDDS Sub_DT'] || '').padStart(5, '0');
      const subDistrictName = String(rowData['SUB-DISTRICT NAME'] || '').trim();
      const plcnCode = String(rowData['MDDS PLCN'] || '').padStart(6, '0');
      const villageName = String(rowData['Area Name'] || '').trim();

      // Skip invalid rows gracefully
      if (!stcCode || !villageName || stcCode === '00' || !plcnCode) continue;

      if (!stateCache[stcCode]) {
        stateCache[stcCode] = { name: stateName };
      }
      if (!districtCache[dtCode]) {
        districtCache[dtCode] = { name: districtName, stc: stcCode };
      }
      if (!subDistrictCache[subDtCode]) {
        subDistrictCache[subDtCode] = { name: subDistrictName, dt: dtCode };
      }

      villagesToInsert.push({
        name: villageName,
        code: plcnCode,
        subDtCode: subDtCode // Temporary tracking to map to real ID later
      });
    }

    // Stage 2: Database Inserts (Upserts for Dimensions)
    try {
      console.log(`- Upserting State mapped inside file...`);
      for (const [code, meta] of Object.entries(stateCache)) {
        const dbState = await prisma.state.upsert({
          where: { code },
          update: {},
          create: { name: meta.name, code, country_id: india.id }
        });
        stateCache[code].id = dbState.id;
      }

      console.log(`- Upserting ${Object.keys(districtCache).length} Districts...`);
      for (const [code, meta] of Object.entries(districtCache)) {
        const stateId = stateCache[meta.stc].id;
        const dbDist = await prisma.district.upsert({
          where: { code },
          update: {},
          create: { name: meta.name, code, state_id: stateId }
        });
        districtCache[code].id = dbDist.id;
      }

      console.log(`- Upserting ${Object.keys(subDistrictCache).length} Sub-Districts...`);
      for (const [code, meta] of Object.entries(subDistrictCache)) {
        const distId = districtCache[meta.dt].id;
        const dbSub = await prisma.sub_district.upsert({
          where: { code },
          update: {},
          create: { name: meta.name, code, district_id: distId }
        });
        subDistrictCache[code].id = dbSub.id;
      }

      // Stage 3: Map village array and Batch Insert
      const mappedVillages = villagesToInsert.map(v => ({
        name: v.name,
        code: v.code,
        sub_district_id: subDistrictCache[v.subDtCode].id
      }));

      // Find Existing to "Skip Duplicates" manually since Postgres createMany with skipDuplicates needs care depending on schema checks.
      // Easiest is using Prisma's skipDuplicates flag on createMany.
      console.log(`- Batch inserting ${mappedVillages.length} Villages using Chunks...`);
      let chunksProcessed = 0;
      
      for (let i = 0; i < mappedVillages.length; i += MAX_BATCH_SIZE) {
        const chunk = mappedVillages.slice(i, i + MAX_BATCH_SIZE);
        await prisma.village.createMany({
          data: chunk,
          skipDuplicates: true
        });
        chunksProcessed++;
        
        // Minor stdout logic so user sees progress linearly
        if (chunksProcessed % 5 === 0 || i + MAX_BATCH_SIZE >= mappedVillages.length) {
            process.stdout.write(`\rInserted Data Chunk [${Math.min(i + MAX_BATCH_SIZE, mappedVillages.length)} / ${mappedVillages.length}]`);
        }
      }

      console.log(`\n✅ ${file} successfully bridged inside the database in ${((Date.now() - start) / 1000).toFixed(2)}s`);
    } catch (e) {
      console.error(`\n❌ Error syncing ${file}:`, e.message);
    }
  }

  console.log('\n\n🚀 ALL FILES COMPLETED SUCCESSFULLY!');
}

seed()
  .catch(e => console.error(e))
  .finally(() => prisma.$disconnect());
