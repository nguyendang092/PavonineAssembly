/** Sinh firebase/database.rules.json từ firebase/databaseRules.mjs — `npm run rules:build`. */
import { writeFileSync } from "node:fs";
import { serializeDatabaseRules } from "../firebase/databaseRules.mjs";

const out = new URL("../firebase/database.rules.json", import.meta.url);
writeFileSync(out, serializeDatabaseRules());
console.log("Đã ghi firebase/database.rules.json");
