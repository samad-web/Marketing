export const REQUIRED_SHEET_COLUMNS = ['headline', 'date'];
export const OPTIONAL_SHEET_COLUMNS = ['time', 'frequency', 'caption', 'recipient_group', 'template', 'variables', 'formats'];

export interface SheetValidationResult {
  valid: boolean;
  missingRequired: string[];
  warnings: string[];
}

export function validateSheetStructure(headers: string[]): SheetValidationResult {
  const headerLower = new Set(headers.map(h => h.toLowerCase().trim()));

  const missingRequired: string[] = [];
  for (const required of REQUIRED_SHEET_COLUMNS) {
    if (!headerLower.has(required.toLowerCase())) {
      missingRequired.push(required);
    }
  }

  const warnings: string[] = [];
  const foundOptional = OPTIONAL_SHEET_COLUMNS.filter(col =>
    headerLower.has(col.toLowerCase())
  );

  if (foundOptional.length === 0) {
    warnings.push('No optional columns found (time, frequency, caption, etc). Posters will use defaults.');
  }

  return {
    valid: missingRequired.length === 0,
    missingRequired,
    warnings,
  };
}
