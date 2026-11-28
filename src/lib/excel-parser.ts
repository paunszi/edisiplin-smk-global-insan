import type { SchoolClass } from "@/types/database";

export interface ParsedStudentItem {
  nisn: string;
  nis: string | null;
  full_name: string;
  gender: "L" | "P";
  class_id: string;
  parent_phone_wa: null;
}

export function toTitleCase(input: string): string {
  return input
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function cleanStr(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * Finds the best class matching a rombel name or wali kelas name.
 */
export function findMatchingClass(
  rombelName: string,
  waliName: string | null,
  classes: SchoolClass[]
): SchoolClass | null {
  if (!classes || classes.length === 0) return null;
  const cleanRombel = cleanStr(rombelName);

  // 1. Exact or normalized name match (e.g. "XI TKJ" matches "XI-TKJ")
  const exact = classes.find((c) => cleanStr(c.name) === cleanRombel);
  if (exact) return exact;

  // 2. Partial match (e.g. "xitkj" inside "xi tkj 1")
  const partial = classes.find((c) => cleanRombel.includes(cleanStr(c.name)) || cleanStr(c.name).includes(cleanRombel));
  if (partial) return partial;

  // 3. Match via Wali Kelas name if available (e.g. rombel "wali 1" with Wali Kelas "AVANDI BENARDI")
  if (waliName) {
    const cleanWali = cleanStr(waliName);
    const byWali = classes.find((c) => cleanStr(c.wali_kelas_name).includes(cleanWali) || cleanWali.includes(cleanStr(c.wali_kelas_name)));
    if (byWali) return byWali;
  }

  return classes[0] || null;
}

/**
 * Parses attendance / Dapodik text (CSV, TSV, Semicolon-delimited, or exported Excel sheet text)
 */
export function parseAttendanceText(
  text: string,
  classes: SchoolClass[]
): {
  students: ParsedStudentItem[];
  classesDetected: string[];
  totalParsed: number;
} {
  const lines = text.split(/\r?\n/);
  let currentClass: SchoolClass | null = classes[0] || null;
  let currentRombelName = "";
  const studentMap = new Map<string, ParsedStudentItem>();
  const detectedClassesSet = new Set<string>();

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Detect Rombel header, e.g.:
    // Jenis Rombel: 16 - Tidak Diketahui - Nama Rombel: XI TKJ - Semester Ganjil - Wali Kelas: AVANDI BENARDI
    // or Nama Rombel: XI-TSM
    if (line.includes("Nama Rombel:") || line.includes("Jenis Rombel:")) {
      const rombelMatch = line.match(/Nama Rombel:\s*([^,-]+)/i);
      const waliMatch = line.match(/Wali Kelas:\s*([^,-]+)/i);

      const rombelName = rombelMatch ? rombelMatch[1].trim() : "";
      const waliName = waliMatch ? waliMatch[1].trim() : null;

      if (rombelName) {
        currentRombelName = rombelName;
        const matched = findMatchingClass(rombelName, waliName, classes);
        if (matched) {
          currentClass = matched;
          detectedClassesSet.add(matched.name);
        }
      }
      continue;
    }

    // Process student row
    // Support comma (,), semicolon (;), and tab (\t)
    const cols = line.split(/[,;\t]/).map((c) => c.trim().replace(/^["']|["']$/g, ""));

    if (cols.length >= 3) {
      const col0 = cols[0];
      const col1 = cols[1];
      // Index column matches 1, 1.0, 1.00, 1,0
      const isIndex = /^\d+([.,]\d+)?$/.test(col0);

      let nisn = "";
      let nis: string | null = null;
      let rawName = "";
      let rawGender = "L";

      if (isIndex && (col1.includes("/") || /^\d{8,12}$/.test(col1.replace(/\D/g, "")))) {
        if (col1.includes("/")) {
          const parts = col1.split("/").map((x) => x.trim());
          nisn = parts[0];
          nis = parts[1] || null;
        } else {
          nisn = col1;
        }
        rawName = cols[2];
        rawGender = cols[3] || "L";
      } else if (cols[0].includes("/") || /^\d{8,12}$/.test(cols[0].replace(/\D/g, ""))) {
        if (cols[0].includes("/")) {
          const parts = cols[0].split("/").map((x) => x.trim());
          nisn = parts[0];
          nis = parts[1] || null;
        } else {
          nisn = cols[0];
        }
        rawName = cols[1];
        rawGender = cols[2] || "L";
      }

      const cleanNisn = nisn.replace(/\D/g, "");

      // Valid student row
      if (cleanNisn.length >= 8 && rawName && !/keterangan|nomor|urut|jumlah|tanggal/i.test(rawName)) {
        const fullName = toTitleCase(rawName);
        const gender: "L" | "P" = rawGender.trim().toUpperCase() === "P" ? "P" : "L";
        const assignedClassId = currentClass?.id || classes[0]?.id || "cls-default";

        const existing = studentMap.get(cleanNisn);
        const isGenericRombel = /^wali\s*\d+/i.test(currentRombelName);

        // If not seen yet, or if previous was generic wali group and current is a specific class, upgrade!
        if (!existing || (!isGenericRombel && existing)) {
          studentMap.set(cleanNisn, {
            nisn: cleanNisn,
            nis: nis ? nis.replace(/\D/g, "") || null : null,
            full_name: fullName,
            gender,
            class_id: assignedClassId,
            parent_phone_wa: null,
          });
        }
      }
    }
  }

  return {
    students: Array.from(studentMap.values()),
    classesDetected: Array.from(detectedClassesSet),
    totalParsed: studentMap.size,
  };
}

/**
 * Dynamically loads SheetJS (XLSX) from CDN in the browser if not already available.
 * Avoids heavy node dependencies and lockfile mismatch issues on build.
 */
export async function loadXlsxLibrary(): Promise<any> {
  if (typeof window !== "undefined" && (window as any).XLSX) {
    return (window as any).XLSX;
  }
  return new Promise((resolve, reject) => {
    if (typeof document === "undefined") {
      reject(new Error("File Excel hanya dapat dibaca di sisi browser."));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";
    script.async = true;
    script.onload = () => {
      if ((window as any).XLSX) {
        resolve((window as any).XLSX);
      } else {
        reject(new Error("Gagal menginisialisasi modul XLSX"));
      }
    };
    script.onerror = () => {
      // Fallback CDN
      const fallbackScript = document.createElement("script");
      fallbackScript.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
      fallbackScript.async = true;
      fallbackScript.onload = () => {
        if ((window as any).XLSX) {
          resolve((window as any).XLSX);
        } else {
          reject(new Error("Gagal menginisialisasi modul XLSX"));
        }
      };
      fallbackScript.onerror = () => {
        reject(new Error("Gagal mengunduh parser Excel. Pastikan koneksi internet aktif atau gunakan tab 'Tempel Teks'."));
      };
      document.head.appendChild(fallbackScript);
    };
    document.head.appendChild(script);
  });
}

/**
 * Universal importer for .xlsx, .xls, .csv, and .txt files
 */
export async function parseExcelOrCsvFile(
  file: File,
  classes: SchoolClass[]
): Promise<{
  students: ParsedStudentItem[];
  classesDetected: string[];
  totalParsed: number;
}> {
  const fileName = file.name.toLowerCase();

  if (fileName.endsWith(".xlsx") || fileName.endsWith(".xls")) {
    const XLSX = await loadXlsxLibrary();
    const arrayBuffer = await file.arrayBuffer();
    const wb = XLSX.read(arrayBuffer, { type: "array" });

    let combinedText = "";
    for (const sheetName of wb.SheetNames) {
      const sheet = wb.Sheets[sheetName];
      if (sheet) {
        combinedText += XLSX.utils.sheet_to_csv(sheet) + "\n";
      }
    }
    return parseAttendanceText(combinedText, classes);
  }

  // Plain CSV / Text
  const text = await file.text();
  return parseAttendanceText(text, classes);
}
