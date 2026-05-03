const XLSX = require("xlsx");
const path = require("path");

const filePath = path.join(__dirname, "..", "data", "eurovision-2026.xlsx");

const workbook = XLSX.readFile(filePath);

console.log("File letto correttamente.");
console.log("Fogli trovati:");
console.log(workbook.SheetNames);

for (const sheetName of workbook.SheetNames) {
  const sheet = workbook.Sheets[sheetName];
  const range = XLSX.utils.decode_range(sheet["!ref"] || "A1:A1");

  console.log("\n-------------------------");
  console.log(`Foglio: ${sheetName}`);
  console.log(`Intervallo usato: ${sheet["!ref"] || "vuoto"}`);
  console.log(`Righe: ${range.e.r + 1}`);
  console.log(`Colonne: ${range.e.c + 1}`);

  const preview = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: null,
    range: 0,
  }).slice(0, 5);

  console.log("Prime 5 righe:");
  console.table(preview);
}