import { db } from "./index";
import { seed } from "./seed-data";

seed(db)
  .then(() => {
    console.log("✓ Demo data loaded");
    process.exit(0);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
