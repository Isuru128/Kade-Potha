import { connectDB, disconnectDB } from '../config/db.js';
import { seedCatalogFromFile } from '../services/catalog.service.js';

const run = async () => {
  try {
    await connectDB();
    const { inserted, total } = await seedCatalogFromFile();
    console.log(
      `Catalog seed complete: ${inserted} new items added (${total} total shared products available to all users).`
    );
    await disconnectDB();
    process.exit(0);
  } catch (error) {
    console.error('Failed to seed Sri Lankan product catalog:', error);
    await disconnectDB().catch(() => {});
    process.exit(1);
  }
};

run();
