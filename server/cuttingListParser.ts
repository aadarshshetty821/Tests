/**
 * Enhanced cutting list parser for Excel files
 * Handles multi-sheet workbooks with elevation-based cutting data
 */

export interface ParsedCuttingListRow {
  code: string;
  name: string;
  length: number;
  width: number;
  thickness: number;
  quantity: number;
  material: string;
  cuttingLength: number;
  cuttingWidth: number;
  grain: string;
  machines: string[]; // A, B, C, D, ACBD etc
  squareFeet: number;
}

export interface ElevationData {
  elevationName: string;
  rows: ParsedCuttingListRow[];
  totalSheets: number;
  machineRequirements: Record<string, number>; // machine -> sheet count
}

/**
 * Parse Excel cutting list data
 * Expected format: Multiple sheets (A, B, C, D, etc.) with cutting data
 */
export function parseCuttingListExcel(excelData: any[]): ElevationData[] {
  const elevations: ElevationData[] = [];

  // Process each sheet as an elevation
  for (const sheet of excelData) {
    if (!sheet || !Array.isArray(sheet.data)) continue;

    const sheetName = sheet.name || "Unknown";
    const rows = sheet.data as any[];

    // Skip header rows and find data start
    const dataStartIdx = findDataStartRow(rows);
    if (dataStartIdx === -1) continue;

    const parsedRows: ParsedCuttingListRow[] = [];
    const machineRequirements: Record<string, number> = {};
    let totalSheets = 0;

    // Parse each data row
    for (let i = dataStartIdx; i < rows.length; i++) {
      const row = rows[i];
      if (!row || !row[1]) continue; // Skip empty rows

      try {
        const parsed = parseRow(row);
        if (parsed) {
          parsedRows.push(parsed);

          // Accumulate machine requirements
          for (const machine of parsed.machines) {
            machineRequirements[machine] = (machineRequirements[machine] || 0) + parsed.quantity;
          }

          totalSheets += parsed.quantity;
        }
      } catch (error) {
        console.warn(`Failed to parse row ${i} in sheet ${sheetName}:`, error);
      }
    }

    if (parsedRows.length > 0) {
      elevations.push({
        elevationName: sheetName,
        rows: parsedRows,
        totalSheets,
        machineRequirements,
      });
    }
  }

  return elevations;
}

/**
 * Find the row where actual data starts (after headers)
 */
function findDataStartRow(rows: any[]): number {
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (Array.isArray(row)) {
      // Look for "CODE" or similar header indicators
      const rowStr = row.join(",").toLowerCase();
      if (rowStr.includes("code") && rowStr.includes("name")) {
        return i + 1; // Data starts after header
      }
    }
  }
  return -1;
}

/**
 * Parse a single row from cutting list
 */
function parseRow(row: any[]): ParsedCuttingListRow | null {
  try {
    // Column mapping based on typical cutting list format
    const code = String(row[1] || "").trim();
    const name = String(row[2] || "").trim();
    const length = parseFloat(row[3]) || 0;
    const width = parseFloat(row[4]) || 0;
    const thickness = parseFloat(row[5]) || 0;
    const quantity = parseInt(row[6]) || 0;
    const material = String(row[8] || "").trim();
    const cuttingLength = parseFloat(row[9]) || length;
    const cuttingWidth = parseFloat(row[10]) || width;
    const grain = String(row[12] || "").trim();
    const squareFeet = parseFloat(row[19]) || 0;

    // Extract machine assignments from columns (typically A, B, C, D)
    const machines: string[] = [];
    const machineColumns = [13, 14, 15, 16, 17]; // Columns for A, B, C, D, ACBD
    const machineNames = ["A", "B", "C", "D", "ACBD"];

    for (let i = 0; i < machineColumns.length; i++) {
      const value = row[machineColumns[i]];
      if (value && String(value).trim()) {
        machines.push(machineNames[i]);
      }
    }

    // Validate required fields
    if (!code || !name || quantity === 0) {
      return null;
    }

    return {
      code,
      name,
      length,
      width,
      thickness,
      quantity,
      material,
      cuttingLength,
      cuttingWidth,
      grain,
      machines: machines.length > 0 ? machines : ["A"], // Default to A if not specified
      squareFeet,
    };
  } catch (error) {
    console.warn("Error parsing row:", error);
    return null;
  }
}

/**
 * Map machine codes to actual machine types
 */
export function mapMachineTypes(
  machineCode: string,
  machineMapping: Record<string, string> = {}
): string {
  const defaultMapping: Record<string, string> = {
    A: "CNC1",
    B: "CNC2",
    C: "Beamsaw",
    D: "Edgebanding",
    ACBD: "Mixed",
  };

  return machineMapping[machineCode] || defaultMapping[machineCode] || machineCode;
}

/**
 * Calculate total sheets needed per machine type
 */
export function calculateMachineSheets(
  elevations: ElevationData[],
  machineMapping?: Record<string, string>
): Record<string, number> {
  const totalByMachine: Record<string, number> = {};

  for (const elevation of elevations) {
    for (const [machineCode, sheets] of Object.entries(elevation.machineRequirements)) {
      const machineType = mapMachineTypes(machineCode, machineMapping);
      totalByMachine[machineType] = (totalByMachine[machineType] || 0) + sheets;
    }
  }

  return totalByMachine;
}

/**
 * Generate summary report from parsed cutting lists
 */
export function generateCuttingListSummary(elevations: ElevationData[]) {
  const summary = {
    totalElevations: elevations.length,
    totalSheets: 0,
    elevationDetails: [] as any[],
    machineBreakdown: {} as Record<string, number>,
  };

  for (const elevation of elevations) {
    summary.totalSheets += elevation.totalSheets;
    summary.elevationDetails.push({
      name: elevation.elevationName,
      sheets: elevation.totalSheets,
      machines: elevation.machineRequirements,
    });

    // Accumulate machine breakdown
    for (const [machine, sheets] of Object.entries(elevation.machineRequirements)) {
      summary.machineBreakdown[machine] = (summary.machineBreakdown[machine] || 0) + sheets;
    }
  }

  return summary;
}
