'use client';

import { useRef, useState } from 'react';
import {
  importUsers,
  getUsageSummary,
  type ImportUserRow,
  type ImportUsersResponse,
  type UsageSummaryResponse,
} from '@/lib/services/api';
import styles from './admin.module.css';

type Tab = 'import' | 'usage';
type ImportMode = 'csv' | 'manual';

const EXPECTED_HEADERS = ['first_name', 'last_name', 'email', 'password', 'date_of_birth'];
const IMPORT_ERROR_LABELS: Record<string, string> = {
  duplicate_email: 'Email already exists',
  profile_upsert_failed: 'Failed to create user profile',
  entitlement_upsert_failed: 'Failed to assign access entitlement',
  create_user_failed: 'Failed to create auth user',
};

function splitNonEmptyLines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function normalizeDateOfBirth(raw: string): string | null {
  const value = raw.trim();

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }

  const mmddyy = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (!mmddyy) {
    return null;
  }

  const month = Number(mmddyy[1]);
  const day = Number(mmddyy[2]);
  const yearPart = mmddyy[3];

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const year = yearPart.length === 2 ? 2000 + Number(yearPart) : Number(yearPart);
  if (year < 1900 || year > 2100) {
    return null;
  }

  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseCsvRows(text: string): ImportUserRow[] {
  const lines = splitNonEmptyLines(text);
  if (lines.length === 0) {
    return [];
  }

  let startIndex = 0;
  const firstLineCols = lines[0].split(',').map((col) => col.trim().toLowerCase());
  const looksLikeHeader = EXPECTED_HEADERS.every((header, idx) => firstLineCols[idx] === header);
  if (looksLikeHeader) {
    startIndex = 1;
  }

  const rows: ImportUserRow[] = [];
  for (let i = startIndex; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim());

    if (cols.length < 5) {
      throw new Error(`CSV row ${i + 1} must have 5 columns`);
    }

    const dob = normalizeDateOfBirth(cols[4]);
    if (!dob) {
      throw new Error(`Row ${i + 1}: date_of_birth must be YYYY-MM-DD or M/D/YY`);
    }

    rows.push({
      first_name: cols[0],
      last_name: cols[1],
      email: cols[2],
      password: cols[3],
      date_of_birth: dob,
    });
  }

  return rows;
}

function parseManualRows(input: {
  firstNames: string;
  lastNames: string;
  emails: string;
  passwords: string;
  dateOfBirths: string;
}): ImportUserRow[] {
  const firstNames = splitNonEmptyLines(input.firstNames);
  const lastNames = splitNonEmptyLines(input.lastNames);
  const emails = splitNonEmptyLines(input.emails);
  const passwords = splitNonEmptyLines(input.passwords);
  const dateOfBirths = splitNonEmptyLines(input.dateOfBirths);

  const counts = [firstNames.length, lastNames.length, emails.length, passwords.length, dateOfBirths.length];
  const total = firstNames.length;

  if (total === 0) {
    throw new Error('Add at least one line in the First Names box');
  }

  if (!counts.every((count) => count === total)) {
    throw new Error('All manual input boxes must have the same number of non-empty lines');
  }

  const rows: ImportUserRow[] = [];
  for (let i = 0; i < total; i++) {
    const dob = normalizeDateOfBirth(dateOfBirths[i]);
    if (!dob) {
      throw new Error(`Line ${i + 1}: date_of_birth must be YYYY-MM-DD or M/D/YY`);
    }

    rows.push({
      first_name: firstNames[i],
      last_name: lastNames[i],
      email: emails[i],
      password: passwords[i],
      date_of_birth: dob,
    });
  }

  return rows;
}

function getImportErrorLabel(error?: string): string {
  if (!error) {
    return 'Unknown error';
  }

  return IMPORT_ERROR_LABELS[error] ?? error;
}

export default function AdminClient() {
  const [activeTab, setActiveTab] = useState<Tab>('import');
  const [importMode, setImportMode] = useState<ImportMode>('manual');
  const [importStatus, setImportStatus] = useState<string>('');
  const [importResults, setImportResults] = useState<ImportUsersResponse | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  const [manualFirstNames, setManualFirstNames] = useState('');
  const [manualLastNames, setManualLastNames] = useState('');
  const [manualEmails, setManualEmails] = useState('');
  const [manualDateOfBirths, setManualDateOfBirths] = useState('');
  const manualPasswordsRef = useRef<HTMLTextAreaElement | null>(null);

  const [usageData, setUsageData] = useState<UsageSummaryResponse | null>(null);
  const [isLoadingUsage, setIsLoadingUsage] = useState(false);
  const [usageError, setUsageError] = useState('');

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [orgFilter, setOrgFilter] = useState('');

  const handleImport = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const formData = new FormData(e.currentTarget);
    const organization = String(formData.get('organization') ?? '').trim();

    if (!organization) {
      setImportStatus('Please provide organization');
      return;
    }

    setIsImporting(true);
    setImportStatus('Processing...');
    setImportResults(null);

    try {
      let rows: ImportUserRow[] = [];

      if (importMode === 'csv') {
        const csvFile = formData.get('csvFile') as File | null;
        if (!csvFile) {
          throw new Error('Please upload a CSV file');
        }
        const text = await csvFile.text();
        rows = parseCsvRows(text);
      } else {
        const manualPasswords = manualPasswordsRef.current?.value ?? '';
        rows = parseManualRows({
          firstNames: manualFirstNames,
          lastNames: manualLastNames,
          emails: manualEmails,
          passwords: manualPasswords,
          dateOfBirths: manualDateOfBirths,
        });
      }

      if (rows.length === 0) {
        throw new Error('No valid rows found to import');
      }

      const response = await importUsers({ organization, rows });
      setImportResults(response);
      setImportStatus(`Import complete: ${response.created} created, ${response.failed} failed`);
    } catch (err) {
      setImportStatus(err instanceof Error ? err.message : 'Import failed');
    } finally {
      if (manualPasswordsRef.current) {
        manualPasswordsRef.current.value = '';
      }
      setIsImporting(false);
    }
  };

  const handleUsageFetch = async () => {
    if (!fromDate || !toDate) {
      setUsageError('Please select date range');
      return;
    }

    setIsLoadingUsage(true);
    setUsageError('');
    setUsageData(null);

    try {
      const data = await getUsageSummary(fromDate, toDate, orgFilter || undefined);
      setUsageData(data);
    } catch (err) {
      setUsageError(err instanceof Error ? err.message : 'Failed to fetch usage');
    } finally {
      setIsLoadingUsage(false);
    }
  };

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Admin Dashboard</h1>

      <div className={styles.tabs}>
        <button
          className={`${styles.tab} ${activeTab === 'import' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('import')}
        >
          Import Users
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'usage' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('usage')}
        >
          Usage Summary
        </button>
      </div>

      {activeTab === 'import' && (
        <div className={styles.panel}>
          <form onSubmit={handleImport} className={`${styles.form} ph-no-capture`} data-ph-no-capture="true">
            <div className={styles.field}>
              <label htmlFor="organization">Organization</label>
              <input
                type="text"
                id="organization"
                name="organization"
                placeholder="e.g., Eastlake DECA"
                required
              />
            </div>

            <div className={styles.subTabs}>
              <button
                type="button"
                className={`${styles.subTab} ${importMode === 'manual' ? styles.activeSubTab : ''}`}
                onClick={() => setImportMode('manual')}
              >
                Manual Entry
              </button>
              <button
                type="button"
                className={`${styles.subTab} ${importMode === 'csv' ? styles.activeSubTab : ''}`}
                onClick={() => setImportMode('csv')}
              >
                CSV Upload
              </button>
            </div>

            {importMode === 'manual' ? (
              <>
                <p className={styles.helpText}>
                  Enter one user per line in each box. All boxes must have the same number of lines.
                </p>
                <div className={styles.field}>
                  <label htmlFor="manualFirstNames">First Names (one per line)</label>
                  <textarea
                    id="manualFirstNames"
                    value={manualFirstNames}
                    onChange={(e) => setManualFirstNames(e.target.value)}
                    placeholder={'harshit\ntest\ntry'}
                    rows={6}
                    required={importMode === 'manual'}
                  />
                </div>
                <div className={styles.field}>
                  <label htmlFor="manualLastNames">Last Names (one per line)</label>
                  <textarea
                    id="manualLastNames"
                    value={manualLastNames}
                    onChange={(e) => setManualLastNames(e.target.value)}
                    placeholder={'agrawal\nflow\nuser'}
                    rows={6}
                    required={importMode === 'manual'}
                  />
                </div>
                <div className={styles.field}>
                  <label htmlFor="manualEmails">Emails (one per line)</label>
                  <textarea
                    id="manualEmails"
                    value={manualEmails}
                    onChange={(e) => setManualEmails(e.target.value)}
                    placeholder={'harshit@example.com\ntest@example.com\ntry@example.com'}
                    rows={6}
                    required={importMode === 'manual'}
                  />
                </div>
                <div className={styles.field}>
                  <label htmlFor="manualPasswords">Passwords (one per line)</label>
                  <textarea
                    id="manualPasswords"
                    ref={manualPasswordsRef}
                    className="ph-no-capture"
                    data-ph-no-capture="true"
                    placeholder={'Test123!\nTest456!\nTest789!'}
                    rows={6}
                    required={importMode === 'manual'}
                    autoComplete="off"
                  />
                </div>
                <div className={styles.field}>
                  <label htmlFor="manualDateOfBirths">Date of Births (one per line, YYYY-MM-DD or M/D/YY)</label>
                  <textarea
                    id="manualDateOfBirths"
                    value={manualDateOfBirths}
                    onChange={(e) => setManualDateOfBirths(e.target.value)}
                    placeholder={'2009-05-01\n5/1/09\n04/22/2008'}
                    rows={6}
                    required={importMode === 'manual'}
                  />
                </div>
              </>
            ) : (
              <>
                <div className={styles.field}>
                  <label htmlFor="csvFile">CSV File (first_name,last_name,email,password,date_of_birth)</label>
                  <input
                    type="file"
                    id="csvFile"
                    name="csvFile"
                    accept=".csv"
                    required={importMode === 'csv'}
                  />
                </div>
                <p className={styles.helpText}>
                  Header row is optional. Date format can be YYYY-MM-DD or M/D/YY.
                </p>
              </>
            )}

            <button type="submit" disabled={isImporting} className={styles.button}>
              {isImporting ? 'Importing...' : 'Import Users'}
            </button>
          </form>
          {importStatus && <p className={styles.status}>{importStatus}</p>}
          {importResults && (
            <div className={styles.results}>
              <p>Created: {importResults.created}</p>
              <p>Failed: {importResults.failed}</p>
              {importResults.results.filter((result) => result.status === 'failed').length > 0 && (
                <div className={styles.failedList}>
                  <p className={styles.failedListTitle}>Failed rows</p>
                  <ul>
                    {importResults.results
                      .filter((result) => result.status === 'failed')
                      .map((result, index) => (
                        <li key={`${result.email}-${index}`}>
                          <strong>{result.email}</strong>: {getImportErrorLabel(result.error)}
                        </li>
                      ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === 'usage' && (
        <div className={styles.panel}>
          <div className={styles.filters}>
            <div className={styles.field}>
              <label htmlFor="fromDate">From</label>
              <input
                type="date"
                id="fromDate"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="toDate">To</label>
              <input
                type="date"
                id="toDate"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="orgFilter">Organization (optional)</label>
              <input
                type="text"
                id="orgFilter"
                value={orgFilter}
                onChange={(e) => setOrgFilter(e.target.value)}
                placeholder="Filter by org"
              />
            </div>
            <button onClick={handleUsageFetch} disabled={isLoadingUsage} className={styles.button}>
              {isLoadingUsage ? 'Loading...' : 'Fetch Usage'}
            </button>
          </div>

          {usageError && <p className={styles.error}>{usageError}</p>}

          {usageData && (
            <div className={styles.usageSummary}>
              <h2>Usage Summary</h2>
              <div className={styles.statsGrid}>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>Total Session Minutes</span>
                  <span className={styles.statValue}>{usageData.totals.total_session_minutes.toFixed(2)}</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>AssemblyAI Cost</span>
                  <span className={styles.statValue}>${usageData.totals.assemblyai_estimated_usd.toFixed(6)}</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>Gemini Cost</span>
                  <span className={styles.statValue}>${usageData.totals.gemini_estimated_usd.toFixed(6)}</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>OpenAI Cost</span>
                  <span className={styles.statValue}>${usageData.totals.openai_estimated_usd.toFixed(6)}</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>Storage Cost</span>
                  <span className={styles.statValue}>${usageData.totals.storage_charge_usd.toFixed(6)}</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>Total Cost</span>
                  <span className={styles.statValue}>${usageData.totals.total_estimated_usd.toFixed(6)}</span>
                </div>
              </div>

              {usageData.users.length > 0 && (
                <div className={styles.userTable}>
                  <h3>User Breakdown</h3>
                  <table>
                    <thead>
                      <tr>
                        <th>User ID</th>
                        <th>Minutes</th>
                        <th>AssemblyAI</th>
                        <th>Gemini</th>
                        <th>OpenAI</th>
                      </tr>
                    </thead>
                    <tbody>
                      {usageData.users.map((user) => (
                        <tr key={user.userId}>
                          <td>{user.userId.slice(0, 8)}...</td>
                          <td>{user.minutes.toFixed(2)}</td>
                          <td>${user.assemblyai.toFixed(6)}</td>
                          <td>${user.gemini.toFixed(6)}</td>
                          <td>${user.openai.toFixed(6)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
