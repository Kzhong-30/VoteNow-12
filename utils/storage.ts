import { Poll, VoteRecord } from '@/types';
import { showToast } from '@/components/Toast';

const POLLS_KEY = 'voting_polls';
const VOTES_KEY = 'voting_records';

export type StorageErrorCode = 'UNAVAILABLE' | 'QUOTA_EXCEEDED' | 'ERROR';

export class StorageError extends Error {
  code: StorageErrorCode;
  
  constructor(message: string, code: StorageErrorCode) {
    super(message);
    this.name = 'StorageError';
    this.code = code;
  }
}

function checkStorageAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const test = '__storage_test__';
    localStorage.setItem(test, test);
    localStorage.removeItem(test);
    return true;
  } catch (e) {
    return false;
  }
}

function getStorageErrorMessage(e: unknown): string {
  if (e instanceof DOMException) {
    if (e.name === 'QuotaExceededError') {
      return '存储空间已满，请清理浏览器数据后重试';
    }
  }
  return '存储操作失败，请刷新页面重试';
}

function safeStorageOperation<T>(operation: () => T, fallback: T, showError = true): T {
  if (!checkStorageAvailable()) {
    if (showError) {
      showToast('本地存储不可用，请检查浏览器设置', 'error');
    }
    return fallback;
  }

  try {
    return operation();
  } catch (e) {
    if (showError) {
      showToast(getStorageErrorMessage(e), 'error');
    }
    return fallback;
  }
}

export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

export function getPolls(): Poll[] {
  return safeStorageOperation(() => {
    const data = localStorage.getItem(POLLS_KEY);
    return data ? JSON.parse(data) : [];
  }, []);
}

export function savePolls(polls: Poll[]): void {
  safeStorageOperation(() => {
    localStorage.setItem(POLLS_KEY, JSON.stringify(polls));
  }, undefined);
}

export function getPoll(id: string): Poll | undefined {
  const polls = getPolls();
  return polls.find(p => p.id === id);
}

export function createPoll(poll: Omit<Poll, 'id' | 'createdAt' | 'participantCount'>): Poll | null {
  return safeStorageOperation(() => {
    const polls = getPolls();
    const newPoll: Poll = {
      ...poll,
      id: generateId(),
      createdAt: new Date().toISOString(),
      participantCount: 0,
    };
    polls.push(newPoll);
    localStorage.setItem(POLLS_KEY, JSON.stringify(polls));
    return newPoll;
  }, null);
}

export function updatePoll(updatedPoll: Poll): void {
  safeStorageOperation(() => {
    const polls = getPolls();
    const index = polls.findIndex(p => p.id === updatedPoll.id);
    if (index !== -1) {
      polls[index] = updatedPoll;
      localStorage.setItem(POLLS_KEY, JSON.stringify(polls));
    }
  }, undefined);
}

export function getVoteRecords(): VoteRecord[] {
  return safeStorageOperation(() => {
    const data = localStorage.getItem(VOTES_KEY);
    return data ? JSON.parse(data) : [];
  }, []);
}

export function saveVoteRecords(records: VoteRecord[]): void {
  safeStorageOperation(() => {
    localStorage.setItem(VOTES_KEY, JSON.stringify(records));
  }, undefined);
}

export function getUserVote(pollId: string, fingerprint: string): VoteRecord | undefined {
  const records = getVoteRecords();
  return records.find(r => r.pollId === pollId && r.userFingerprint === fingerprint);
}

export function castVote(pollId: string, optionIds: string[], fingerprint: string): boolean {
  return safeStorageOperation(() => {
    const polls = getPolls();
    const pollIndex = polls.findIndex(p => p.id === pollId);
    if (pollIndex === -1) throw new StorageError('投票不存在', 'ERROR');

    const poll = polls[pollIndex];
    const updatedOptions = poll.options.map(option => {
      if (optionIds.includes(option.id)) {
        return { ...option, votes: option.votes + 1 };
      }
      return option;
    });

    const updatedPoll = {
      ...poll,
      options: updatedOptions,
      participantCount: poll.participantCount + 1,
    };
    polls[pollIndex] = updatedPoll;

    const records = getVoteRecords();
    records.push({
      pollId,
      optionIds,
      userFingerprint: fingerprint,
      votedAt: new Date().toISOString(),
    });

    localStorage.setItem(POLLS_KEY, JSON.stringify(polls));
    localStorage.setItem(VOTES_KEY, JSON.stringify(records));

    return true;
  }, false);
}

export function deletePoll(pollId: string): boolean {
  return safeStorageOperation(() => {
    const polls = getPolls().filter(p => p.id !== pollId);
    const records = getVoteRecords().filter(r => r.pollId !== pollId);
    
    localStorage.setItem(POLLS_KEY, JSON.stringify(polls));
    localStorage.setItem(VOTES_KEY, JSON.stringify(records));
    
    return true;
  }, false);
}

export function exportData(): string {
  const polls = getPolls();
  const records = getVoteRecords();
  return JSON.stringify({ polls, records, exportedAt: new Date().toISOString() }, null, 2);
}

export type ImportMode = 'overwrite' | 'merge';

export type ImportResult = {
  success: boolean;
  mode: ImportMode;
  pollsImported: number;
  pollsSkipped: number;
  votesImported: number;
  votesSkipped: number;
};

export function validateImportData(jsonStr: string): { valid: boolean; data?: any } {
  try {
    const data = JSON.parse(jsonStr);
    if (!data.polls || !Array.isArray(data.polls)) {
      return { valid: false };
    }
    return { valid: true, data };
  } catch {
    return { valid: false };
  }
}

export function importData(jsonStr: string, mode: ImportMode = 'overwrite'): ImportResult {
  return safeStorageOperation(() => {
    const validation = validateImportData(jsonStr);
    if (!validation.valid || !validation.data) {
      throw new Error('无效的数据格式');
    }
    
    const data = validation.data;
    const existingPolls = getPolls();
    const existingRecords = getVoteRecords();

    let pollsImported = 0;
    let pollsSkipped = 0;
    let votesImported = 0;
    let votesSkipped = 0;

    let finalPolls: Poll[];
    let finalRecords: VoteRecord[];

    if (mode === 'overwrite') {
      finalPolls = data.polls;
      finalRecords = data.records || [];
      pollsImported = data.polls.length;
      votesImported = data.records?.length || 0;
    } else {
      const existingPollIds = new Set(existingPolls.map(p => p.id));
      finalPolls = [...existingPolls];
      
      for (const poll of data.polls) {
        if (!existingPollIds.has(poll.id)) {
          finalPolls.push(poll);
          pollsImported++;
        } else {
          pollsSkipped++;
        }
      }

      const existingRecordKeys = new Set(
        existingRecords.map(r => `${r.pollId}-${r.userFingerprint}`)
      );
      finalRecords = [...existingRecords];
      
      if (data.records && Array.isArray(data.records)) {
        for (const record of data.records) {
          const key = `${record.pollId}-${record.userFingerprint}`;
          if (!existingRecordKeys.has(key)) {
            finalRecords.push(record);
            votesImported++;
          } else {
            votesSkipped++;
          }
        }
      }
    }

    localStorage.setItem(POLLS_KEY, JSON.stringify(finalPolls));
    localStorage.setItem(VOTES_KEY, JSON.stringify(finalRecords));
    
    return {
      success: true,
      mode,
      pollsImported,
      pollsSkipped,
      votesImported,
      votesSkipped,
    };
  }, {
    success: false as boolean,
    mode: 'overwrite' as ImportMode,
    pollsImported: 0,
    pollsSkipped: 0,
    votesImported: 0,
    votesSkipped: 0,
  } as ImportResult);
}
