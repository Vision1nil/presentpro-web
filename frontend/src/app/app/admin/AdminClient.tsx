'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  deleteAllAdminDecaCatalogScenarios,
  getAdminDecaCatalogBatch,
  getAdminDecaCatalogSummary,
  getUsageSummary,
  importUsers,
  startAdminDecaCatalogBatch,
  type ImportUserRow,
  type ImportUsersResponse,
  type UsageSummaryResponse,
} from '@/lib/services/api';
import {
  ADMIN_DECA_GENERATION_MODELS,
  type AdminDecaCatalogBatchEventStatus,
  type AdminDecaCatalogBatchProgress,
  type AdminDecaCatalogBatchStatus,
  type AdminDecaCatalogSummaryResponse,
  type AdminDecaGenerationModelKey,
} from '@/lib/types/adminDecaCatalog';
import type { DecaEvent } from '@/lib/types/drills';
import styles from './admin.module.css';

type Tab = 'import' | 'usage' | 'catalog';
type ImportMode = 'csv' | 'manual';

const EXPECTED_HEADERS = ['first_name', 'last_name', 'email', 'password', 'date_of_birth'];
const IMPORT_ERROR_LABELS: Record<string, string> = {
  duplicate_email: 'Email already exists',
  profile_upsert_failed: 'Failed to create user profile',
  entitlement_upsert_failed: 'Failed to assign access entitlement',
  create_user_failed: 'Failed to create auth user',
};

const DEFAULT_CATALOG_COUNT_PER_EVENT = '5';
const DEFAULT_CATALOG_MODEL_KEY = ADMIN_DECA_GENERATION_MODELS[0]?.key ?? 'gemini-3-flash-preview';
const MAX_CATALOG_BATCH_EVENTS = 20;
const TERMINAL_CATALOG_BATCH_STATUSES: AdminDecaCatalogBatchStatus[] = [
  'completed',
  'completed_partial',
  'failed',
];

function getBatchStatusLabel(status: AdminDecaCatalogBatchStatus): string {
  switch (status) {
    case 'queued':
      return 'Queued';
    case 'running':
      return 'Running';
    case 'completed':
      return 'Completed';
    case 'completed_partial':
      return 'Completed partial';
    case 'failed':
      return 'Failed';
  }
}

function getBatchEventStatusLabel(status: AdminDecaCatalogBatchEventStatus): string {
  switch (status) {
    case 'queued':
      return 'Queued';
    case 'running':
      return 'Running';
    case 'published':
      return 'Published';
    case 'published_partial':
      return 'Published partial';
    case 'failed':
      return 'Failed';
  }
}

function getCatalogStatusPillClass(status: AdminDecaCatalogBatchStatus | AdminDecaCatalogBatchEventStatus): string {
  switch (status) {
    case 'queued':
      return styles.catalogStatusQueued;
    case 'running':
      return styles.catalogStatusRunning;
    case 'published':
      return styles.catalogStatusPublished;
    case 'published_partial':
      return styles.catalogStatusPublishedPartial;
    case 'completed':
      return styles.catalogStatusCompleted;
    case 'completed_partial':
      return styles.catalogStatusCompletedPartial;
    case 'failed':
      return styles.catalogStatusFailed;
  }
}

function isTerminalCatalogBatchStatus(status: AdminDecaCatalogBatchStatus): boolean {
  return TERMINAL_CATALOG_BATCH_STATUSES.includes(status);
}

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
  const [importPlan, setImportPlan] = useState<'base_monthly' | 'premium_monthly'>('base_monthly');
  const [importDurationMonths, setImportDurationMonths] = useState('');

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

  const [catalogSummary, setCatalogSummary] = useState<AdminDecaCatalogSummaryResponse | null>(null);
  const [catalogSummaryError, setCatalogSummaryError] = useState('');
  const [catalogSummaryStatus, setCatalogSummaryStatus] = useState('');
  const [catalogSelectedEventCodes, setCatalogSelectedEventCodes] = useState<DecaEvent[]>([]);
  const [catalogCountPerEvent, setCatalogCountPerEvent] = useState(DEFAULT_CATALOG_COUNT_PER_EVENT);
  const [catalogModelKey, setCatalogModelKey] = useState<AdminDecaGenerationModelKey>(DEFAULT_CATALOG_MODEL_KEY);
  const [catalogStartStatus, setCatalogStartStatus] = useState('');
  const [catalogStartError, setCatalogStartError] = useState('');
  const [catalogBatchStatusMessage, setCatalogBatchStatusMessage] = useState('');
  const [catalogActiveBatchId, setCatalogActiveBatchId] = useState<string | null>(null);
  const [catalogBatchProgress, setCatalogBatchProgress] = useState<AdminDecaCatalogBatchProgress | null>(null);
  const [catalogBatchError, setCatalogBatchError] = useState('');
  const [isLoadingCatalogSummary, setIsLoadingCatalogSummary] = useState(false);
  const [isStartingCatalogBatch, setIsStartingCatalogBatch] = useState(false);
  const [isDeletingCatalogScenarios, setIsDeletingCatalogScenarios] = useState(false);

  const catalogSupportedEvents = useMemo(() => catalogSummary?.supportedEvents ?? [], [catalogSummary]);
  const catalogSelectedEventSet = useMemo(() => new Set(catalogSelectedEventCodes), [catalogSelectedEventCodes]);
  const selectedCatalogEvents = useMemo(
    () => catalogSupportedEvents.filter((event) => catalogSelectedEventSet.has(event.eventCode)),
    [catalogSupportedEvents, catalogSelectedEventSet]
  );
  const selectedCatalogCount = catalogSelectedEventCodes.length;
  const parsedCatalogCountPerEvent = Number(catalogCountPerEvent);
  const isCatalogCountValid = Number.isInteger(parsedCatalogCountPerEvent) && parsedCatalogCountPerEvent >= 1 && parsedCatalogCountPerEvent <= 50;
  const isCatalogStartDisabled = !catalogSelectedEventCodes.length || !isCatalogCountValid || isStartingCatalogBatch;
  const visibleCatalogBatch = catalogBatchProgress;
  const visibleCatalogBatchIsLive = Boolean(visibleCatalogBatch && !isTerminalCatalogBatchStatus(visibleCatalogBatch.status));
  const catalogSelectionInitializedRef = useRef(false);

  useEffect(() => {
    if (activeTab !== 'catalog') {
      return;
    }

    let cancelled = false;

    const loadSummary = async () => {
      setIsLoadingCatalogSummary(true);
      setCatalogSummaryError('');

      try {
        const summary = await getAdminDecaCatalogSummary();
        if (cancelled) return;

        setCatalogSummary(summary);
        setCatalogSummaryStatus(`Loaded ${summary.totals.supportedEvents} supported DECA events.`);
      } catch (error) {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : 'Failed to load DECA catalog summary';
        setCatalogSummaryError(message);
        setCatalogSummaryStatus('');
      } finally {
        if (!cancelled) {
          setIsLoadingCatalogSummary(false);
        }
      }
    };

    void loadSummary();

    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'catalog' || catalogSupportedEvents.length === 0 || catalogSelectionInitializedRef.current) {
      return;
    }

    catalogSelectionInitializedRef.current = true;
    setCatalogSelectedEventCodes(
      catalogSupportedEvents
        .slice(0, MAX_CATALOG_BATCH_EVENTS)
        .map((event) => event.eventCode)
    );
  }, [activeTab, catalogSupportedEvents]);

  useEffect(() => {
    if (activeTab !== 'catalog' || !catalogActiveBatchId) {
      return;
    }

    let cancelled = false;
    let pollTimer: number | null = null;

    const pollBatch = async () => {
      try {
        const progress = await getAdminDecaCatalogBatch(catalogActiveBatchId);
        if (cancelled) return;

        setCatalogBatchProgress(progress);
        setCatalogBatchError('');
        setCatalogBatchStatusMessage(
          progress.status === 'queued' || progress.status === 'running'
            ? `Batch ${progress.batchId.slice(0, 8)} is ${getBatchStatusLabel(progress.status).toLowerCase()}.`
            : `Batch ${progress.batchId.slice(0, 8)} finished with ${getBatchStatusLabel(progress.status).toLowerCase()}.`
        );

        try {
          const summary = await getAdminDecaCatalogSummary();
          if (cancelled) return;

          setCatalogSummary(summary);
          setCatalogSummaryError('');
          setCatalogSummaryStatus(`Loaded ${summary.totals.supportedEvents} supported DECA events.`);
        } catch (summaryError) {
          if (cancelled) return;
          const message = summaryError instanceof Error ? summaryError.message : 'Failed to refresh DECA catalog summary';
          setCatalogSummaryError(message);
        }

        if (isTerminalCatalogBatchStatus(progress.status)) {
          setCatalogActiveBatchId(null);
        }
      } catch (error) {
        if (cancelled) return;

        const message = error instanceof Error ? error.message : 'Failed to load DECA catalog batch progress';
        setCatalogBatchError(message);
      }
    };

    void pollBatch();
    pollTimer = window.setInterval(() => {
      void pollBatch();
    }, 3000);

    return () => {
      cancelled = true;
      if (pollTimer) {
        window.clearInterval(pollTimer);
      }
    };
  }, [activeTab, catalogActiveBatchId]);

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
      let durationMonths: number | undefined;
      if (importDurationMonths.trim()) {
        durationMonths = Number(importDurationMonths);
        if (!Number.isInteger(durationMonths) || durationMonths < 1 || durationMonths > 120) {
          throw new Error('Duration must be a whole number between 1 and 120 months');
        }
      }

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

      const response = await importUsers({
        organization,
        rows,
        plan: importPlan,
        durationMonths,
      });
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

  const handleCatalogSelectAll = () => {
    setCatalogSelectedEventCodes(
      catalogSupportedEvents
        .slice(0, MAX_CATALOG_BATCH_EVENTS)
        .map((event) => event.eventCode)
    );
    setCatalogStartError('');
    setCatalogSummaryStatus(`Select up to ${MAX_CATALOG_BATCH_EVENTS} event codes per batch.`);
  };

  const handleCatalogClearSelection = () => {
    setCatalogSelectedEventCodes([]);
    setCatalogStartError('');
    setCatalogSummaryStatus('');
  };

  const handleCatalogToggleEvent = (eventCode: DecaEvent) => {
    let reachedLimit = false;
    setCatalogSelectedEventCodes((current) => {
      if (current.includes(eventCode)) {
        return current.filter((value) => value !== eventCode);
      }

      if (current.length >= MAX_CATALOG_BATCH_EVENTS) {
        reachedLimit = true;
        return current;
      }

      return [...current, eventCode];
    });
    setCatalogStartError(
      reachedLimit ? `Select up to ${MAX_CATALOG_BATCH_EVENTS} event codes per batch.` : ''
    );
    setCatalogSummaryStatus('');
  };

  const handleCatalogRefreshSummary = async () => {
    setIsLoadingCatalogSummary(true);
    setCatalogSummaryError('');

    try {
      const summary = await getAdminDecaCatalogSummary();
      setCatalogSummary(summary);
      setCatalogSummaryError('');
      setCatalogStartError('');
      setCatalogBatchError('');
      setCatalogSummaryStatus(`Loaded ${summary.totals.supportedEvents} supported DECA events.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load DECA catalog summary';
      setCatalogSummaryError(message);
      setCatalogSummaryStatus('');
    } finally {
      setIsLoadingCatalogSummary(false);
    }
  };

  const handleStartCatalogBatch = async () => {
    if (!catalogSelectedEventCodes.length) {
      setCatalogStartError('Select at least one event code.');
      return;
    }

    if (catalogSelectedEventCodes.length > MAX_CATALOG_BATCH_EVENTS) {
      setCatalogStartError(`Select up to ${MAX_CATALOG_BATCH_EVENTS} event codes per batch.`);
      return;
    }

    if (!isCatalogCountValid) {
      setCatalogStartError('Count per event must be between 1 and 50.');
      return;
    }

    setIsStartingCatalogBatch(true);
    setCatalogStartError('');
    setCatalogStartStatus('Starting batch...');
    setCatalogBatchError('');
    setCatalogBatchStatusMessage('');

    try {
      const response = await startAdminDecaCatalogBatch({
        eventCodes: catalogSelectedEventCodes,
        countPerEvent: parsedCatalogCountPerEvent,
        modelKey: catalogModelKey,
      });

      setCatalogStartStatus(`Batch ${response.batchId.slice(0, 8)} queued.`);
      setCatalogActiveBatchId(response.batchId);

      try {
        const progress = await getAdminDecaCatalogBatch(response.batchId);
        setCatalogBatchProgress(progress);
        setCatalogBatchStatusMessage(`Batch ${progress.batchId.slice(0, 8)} is ${getBatchStatusLabel(progress.status).toLowerCase()}.`);
      } catch (progressError) {
        const message = progressError instanceof Error ? progressError.message : 'Failed to load batch progress';
        setCatalogBatchError(message);
      }

      void handleCatalogRefreshSummary();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to start DECA catalog batch';
      setCatalogStartError(message);
      setCatalogStartStatus('');
      setCatalogActiveBatchId(null);
    } finally {
      setIsStartingCatalogBatch(false);
    }
  };

  const handleDeleteAllCatalogScenarios = async () => {
    if (visibleCatalogBatchIsLive) {
      setCatalogStartError('Wait for the current batch to finish before deleting catalog scenarios.');
      return;
    }

    const confirmed = window.confirm(
      'Delete all generated DECA catalog roleplays? This removes both published and unpublished catalog scenarios but keeps batch history.'
    );
    if (!confirmed) {
      return;
    }

    setIsDeletingCatalogScenarios(true);
    setCatalogStartError('');
    setCatalogBatchError('');
    setCatalogStartStatus('Deleting generated DECA catalog roleplays...');

    try {
      const response = await deleteAllAdminDecaCatalogScenarios();
      setCatalogStartStatus(`Deleted ${response.deletedCount} generated DECA roleplays.`);
      await handleCatalogRefreshSummary();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete DECA catalog scenarios';
      setCatalogStartError(message);
      setCatalogStartStatus('');
    } finally {
      setIsDeletingCatalogScenarios(false);
    }
  };

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Admin Dashboard</h1>

      <div className={styles.tabs}>
        <button
          type="button"
          className={`${styles.tab} ${activeTab === 'import' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('import')}
        >
          Import Users
        </button>
        <button
          type="button"
          className={`${styles.tab} ${activeTab === 'usage' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('usage')}
        >
          Usage Summary
        </button>
        <button
          type="button"
          className={`${styles.tab} ${activeTab === 'catalog' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('catalog')}
        >
          DECA Catalog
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

            <div className={styles.field}>
              <label htmlFor="importPlan">Plan</label>
              <select
                id="importPlan"
                name="plan"
                value={importPlan}
                onChange={(e) => setImportPlan(e.target.value as 'base_monthly' | 'premium_monthly')}
              >
                <option value="base_monthly">Base (Monthly)</option>
                <option value="premium_monthly">Premium (Monthly)</option>
              </select>
            </div>

            <div className={styles.field}>
              <label htmlFor="importDuration">Duration (months, leave empty for no expiration)</label>
              <input
                type="number"
                id="importDuration"
                name="durationMonths"
                min="1"
                max="120"
                step="1"
                value={importDurationMonths}
                onChange={(e) => setImportDurationMonths(e.target.value)}
                placeholder="e.g., 6"
                inputMode="numeric"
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

      {activeTab === 'catalog' && (
        <div className={styles.panel}>
          <div className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle}>DECA Catalog Generator</h2>
              <p className={styles.sectionDescription}>
                Start one backend-owned batch across multiple DECA events. Each event stays hidden until its run finishes.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCatalogRefreshSummary}
              disabled={isLoadingCatalogSummary}
              className={styles.subTab}
            >
              {isLoadingCatalogSummary ? 'Refreshing...' : 'Refresh summary'}
            </button>
          </div>

          {catalogSummaryError && <p className={styles.error}>{catalogSummaryError}</p>}
          {catalogStartError && <p className={styles.error}>{catalogStartError}</p>}
          {catalogBatchError && <p className={styles.error}>{catalogBatchError}</p>}
          {catalogSummaryStatus && <p className={styles.status}>{catalogSummaryStatus}</p>}
          {catalogStartStatus && <p className={styles.status}>{catalogStartStatus}</p>}
          {catalogBatchStatusMessage && <p className={styles.status}>{catalogBatchStatusMessage}</p>}

          {catalogSummary ? (
            <>
              <div className={styles.statsGrid}>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>Published Scenarios</span>
                  <span className={styles.statValue}>{catalogSummary.totals.published}</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>Supported Events</span>
                  <span className={styles.statValue}>{catalogSummary.totals.supportedEvents}</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>Empty Events</span>
                  <span className={styles.statValue}>{catalogSummary.totals.emptyEvents}</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>Selected Events</span>
                  <span className={styles.statValue}>{selectedCatalogCount}</span>
                </div>
              </div>

              <div className={styles.catalogLayout}>
                <section className={styles.catalogColumn}>
                  <div className={styles.catalogToolbar}>
                    <div className={styles.field}>
                      <label htmlFor="catalogModelKey">Model</label>
                      <select
                        id="catalogModelKey"
                        value={catalogModelKey}
                        onChange={(e) => setCatalogModelKey(e.target.value as AdminDecaGenerationModelKey)}
                      >
                        {ADMIN_DECA_GENERATION_MODELS.map((model) => (
                          <option key={model.key} value={model.key}>
                            {model.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className={styles.field}>
                      <label htmlFor="catalogCountPerEvent">Count per event</label>
                      <input
                        id="catalogCountPerEvent"
                        type="number"
                        min={1}
                        max={50}
                        step={1}
                        value={catalogCountPerEvent}
                        onChange={(e) => setCatalogCountPerEvent(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className={styles.catalogSelectionBar}>
                    <div>
                      <p className={styles.catalogSelectionTitle}>{selectedCatalogCount} events selected</p>
                      <p className={styles.helpText}>
                        {selectedCatalogEvents.length > 0
                          ? selectedCatalogEvents.map((event) => event.eventCode).join(', ')
                          : 'Pick one or more event codes below.'}
                      </p>
                    </div>
                    <div className={styles.catalogSelectionActions}>
                      <button type="button" className={styles.subTab} onClick={handleCatalogSelectAll}>
                        Select all
                      </button>
                      <button
                        type="button"
                        className={styles.subTab}
                        onClick={handleCatalogClearSelection}
                        disabled={selectedCatalogCount === 0}
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className={styles.catalogEventGrid}>
                    {catalogSupportedEvents.map((event) => {
                      const selected = catalogSelectedEventSet.has(event.eventCode);

                      return (
                        <button
                          key={event.eventCode}
                          type="button"
                          className={`${styles.catalogEventCard} ${selected ? styles.catalogEventCardActive : ''}`}
                          aria-pressed={selected}
                          onClick={() => handleCatalogToggleEvent(event.eventCode)}
                        >
                          <div className={styles.catalogEventHeader}>
                            <span className={styles.catalogEventCode}>{event.eventCode}</span>
                            <span className={styles.catalogEventCount}>
                              {event.publishedCount}/{event.seedCount}
                            </span>
                          </div>
                          <span className={styles.catalogEventName}>{event.eventName}</span>
                          <span className={styles.catalogEventMeta}>{event.cluster}</span>
                        </button>
                      );
                    })}
                </div>

                  <div className={styles.catalogActionRow}>
                    <div className={styles.catalogPrimaryActions}>
                      <button
                        type="button"
                        className={styles.button}
                        onClick={handleStartCatalogBatch}
                        disabled={isCatalogStartDisabled}
                      >
                        {isStartingCatalogBatch ? 'Starting...' : 'Start batch'}
                      </button>
                      <button
                        type="button"
                        className={styles.dangerButton}
                        onClick={handleDeleteAllCatalogScenarios}
                        disabled={isDeletingCatalogScenarios || visibleCatalogBatchIsLive}
                      >
                        {isDeletingCatalogScenarios ? 'Deleting...' : 'Delete All Roleplays'}
                      </button>
                    </div>
                    <p className={styles.helpText}>
                      {selectedCatalogCount > 0
                        ? 'The backend will create the batch, process each event, and publish only successful scenarios at the end of each event.'
                        : 'Select at least one event to enable generation.'}
                    </p>
                  </div>
                </section>

                <aside className={styles.catalogProgressPanel}>
                  <div className={styles.catalogProgressHeader}>
                    <div>
                      <h3 className={styles.sectionTitle}>
                        {visibleCatalogBatch ? (catalogActiveBatchId ? 'Current batch' : 'Last batch') : 'Batch progress'}
                      </h3>
                      <p className={styles.sectionDescription}>
                        {visibleCatalogBatch
                          ? `Batch ${visibleCatalogBatch.batchId.slice(0, 8)} • ${visibleCatalogBatch.requestedCountPerEvent} per event`
                          : 'Start a batch to see progress and publish states here.'}
                      </p>
                    </div>
                    {visibleCatalogBatch && (
                      <span className={`${styles.catalogStatusPill} ${getCatalogStatusPillClass(visibleCatalogBatch.status)}`}>
                        {getBatchStatusLabel(visibleCatalogBatch.status)}
                      </span>
                    )}
                  </div>

                  {visibleCatalogBatchIsLive && (
                    <p className={styles.helpText}>Polling every 3 seconds until the batch finishes.</p>
                  )}

                  {visibleCatalogBatch ? (
                    <>
                      <div className={styles.catalogProgressStats}>
                        <div className={styles.catalogProgressStat}>
                          <span className={styles.statLabel}>Requested</span>
                          <span className={styles.statValue}>{visibleCatalogBatch.totalRequested}</span>
                        </div>
                        <div className={styles.catalogProgressStat}>
                          <span className={styles.statLabel}>Succeeded</span>
                          <span className={styles.statValue}>{visibleCatalogBatch.totalSucceeded}</span>
                        </div>
                        <div className={styles.catalogProgressStat}>
                          <span className={styles.statLabel}>Failed</span>
                          <span className={styles.statValue}>{visibleCatalogBatch.totalFailed}</span>
                        </div>
                      </div>

                      <div className={styles.catalogProgressTableWrap}>
                        <table className={styles.catalogProgressTable}>
                          <thead>
                            <tr>
                              <th>Event</th>
                              <th>Progress</th>
                              <th>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {visibleCatalogBatch.events.map((event) => (
                              <tr key={event.batchEventId}>
                                <td>
                                  <div className={styles.catalogProgressEvent}>
                                    <span className={styles.catalogProgressEventCode}>{event.eventCode}</span>
                                    <span className={styles.catalogProgressEventName}>{event.eventName}</span>
                                  </div>
                                </td>
                                <td>
                                  <span className={styles.catalogProgressText}>
                                    {event.succeededCount}/{event.requestedCount} published
                                  </span>
                                  <span className={styles.catalogProgressText}>
                                    {event.failedCount} failed
                                  </span>
                                </td>
                                <td>
                                  <span className={`${styles.catalogStatusPill} ${getCatalogStatusPillClass(event.status)}`}>
                                    {getBatchEventStatusLabel(event.status)}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : (
                    <div className={styles.catalogEmptyState}>
                      <p>Start a batch to see live event progress.</p>
                    </div>
                  )}
                </aside>
              </div>
            </>
          ) : (
            <div className={styles.catalogEmptyState}>
              <p>{isLoadingCatalogSummary ? 'Loading DECA catalog summary...' : 'Open this tab to load the latest DECA catalog summary.'}</p>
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
