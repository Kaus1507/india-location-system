const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function check() {
  try {
    const stateCount = await prisma.state.count();
    const distCount = await prisma.district.count();
    const subDistCount = await prisma.sub_district.count();
    const villageCount = await prisma.village.count();

    console.log(`=== DATABASE COUNTS ===`);
    console.log(`States: ${stateCount}`);
    console.log(`Districts: ${distCount}`);
    console.log(`Sub-Districts: ${subDistCount}`);
    console.log(`Villages: ${villageCount}`);
    console.log(`=======================`);
    
    if (stateCount === 0 || villageCount === 0) {
       console.log("Database looks empty!");
    } else if (stateCount < 30) {
       console.log(`Only ${stateCount} state(s) found. Not all 30 files are uploaded yet.`);
    } else {
       console.log(`Looks like 30+ files might be uploaded. Villages: ${villageCount}`);
    }

  } catch (err) {
    console.error("Error querying db:", err);
  } finally {
    await prisma.$disconnect();
  }
}

check();
