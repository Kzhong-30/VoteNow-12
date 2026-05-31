'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Poll } from '@/types';
import { getPolls, deletePoll, exportData, importData, ImportMode } from '@/utils/storage';
import { formatCountdown } from '@/utils/datetime';
import { showToast } from '@/components/Toast';
import { confirmDialog } from '@/components/ConfirmDialog';

function CountdownTimer({ deadline }: { deadline: string }) {
  const [timeLeft, setTimeLeft] = useState('');

  useEffect(() => {
    const updateCountdown = () => {
      const now = new Date().getTime();
      const end = new Date(deadline).getTime();
      const diff = end - now;

      if (diff <= 0) {
        setTimeLeft('已结束');
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      if (days > 0) {
        setTimeLeft(`${days}天 ${hours}时 ${minutes}分`);
      } else if (hours > 0) {
        setTimeLeft(`${hours}时 ${minutes}分 ${seconds}秒`);
      } else {
        setTimeLeft(`${minutes}分 ${seconds}秒`);
      }
    };

    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [deadline]);

  return <span className="text-orange-600 font-medium">{timeLeft}</span>;
}

function PollCard({ poll, onDelete }: { poll: Poll; onDelete: (id: string) => void }) {
  const router = useRouter();
  const isEnded = new Date(poll.deadline) < new Date();

  const handleEdit = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    router.push(`/edit/${poll.id}`);
  };

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const confirmed = await confirmDialog({
      title: '删除投票',
      message: '确定要删除这个投票吗？',
      confirmText: '删除',
      cancelText: '取消',
    });
    if (confirmed) {
      onDelete(poll.id);
    }
  };

  return (
    <Link href={`/poll/${poll.id}`}>
      <div className={`p-4 sm:p-6 rounded-xl border-2 transition-all hover:shadow-lg ${
        isEnded 
          ? 'bg-gray-50 border-gray-200 hover:border-gray-300' 
          : 'bg-white border-blue-100 hover:border-blue-300'
      }`}>
        <div className="flex items-start justify-between mb-3">
          <h3 className="text-base sm:text-lg font-semibold text-gray-900 line-clamp-2 flex-1">{poll.title}</h3>
          <div className="flex items-center gap-1 ml-2">
            <span className={`px-2 py-1 text-xs font-medium rounded-full whitespace-nowrap mr-1 ${
              isEnded ? 'bg-gray-200 text-gray-600' : 'bg-green-100 text-green-700'
            }`}>
              {isEnded ? '已结束' : '进行中'}
            </span>
            <button
              onClick={handleEdit}
              className="p-1 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded transition-colors"
              title="编辑投票"
            >
              ✏️
            </button>
            <button
              onClick={handleDelete}
              className="p-1 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
              title="删除投票"
            >
              🗑️
            </button>
          </div>
        </div>
        <p className="text-gray-600 text-sm mb-4 line-clamp-2">{poll.description || '暂无描述'}</p>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between text-sm gap-2">
          <div className="flex items-center gap-4">
            <span className="text-gray-500">
              👥 {poll.participantCount} 人参与
            </span>
            <span className="text-gray-500">
              📊 {poll.options.length} 个选项
            </span>
          </div>
          {!isEnded && <span className="text-orange-600 font-medium">{formatCountdown(poll.deadline)}</span>}
        </div>
      </div>
    </Link>
  );
}

function handleExport() {
  const data = exportData();
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `voting_data_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('数据导出成功', 'success');
}

function handleImport() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json';
  input.onchange = (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const content = event.target?.result as string;
        
        const modeSelection = await confirmDialog({
          title: '选择导入模式',
          message: '覆盖模式：替换现有数据\n合并模式：保留现有数据，只导入新的',
          confirmText: '覆盖导入',
          cancelText: '合并导入',
        });
        
        const mode: ImportMode = modeSelection ? 'overwrite' : 'merge';
        
        if (!modeSelection) {
          const confirmed = await confirmDialog({
            title: '确认合并导入',
            message: '将保留现有数据，只导入新的投票和记录。确定继续吗？',
            confirmText: '确认导入',
            cancelText: '取消',
          });
          if (!confirmed) return;
        } else {
          const confirmed = await confirmDialog({
            title: '确认覆盖导入',
            message: '这将删除所有现有数据并替换为导入的数据。此操作不可撤销！确定继续吗？',
            confirmText: '确认覆盖',
            cancelText: '取消',
          });
          if (!confirmed) return;
        }
        
        const result = importData(content, mode);
        if (result.success) {
          showToast(
            `导入成功：${result.pollsImported} 个投票，${result.votesImported} 条记录${
              result.pollsSkipped + result.votesSkipped > 0 
                ? `（跳过 ${result.pollsSkipped + result.votesSkipped} 条重复数据）` 
                : ''
            }`,
            'success'
          );
          setTimeout(() => window.location.reload(), 1500);
        }
      } catch (err) {
        showToast('导入失败：无效的数据格式', 'error');
      }
    };
    reader.readAsText(file);
  };
  input.click();
}

export default function Home() {
  const [polls, setPolls] = useState<Poll[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'ended'>('all');

  const handleDelete = (pollId: string) => {
    const success = deletePoll(pollId);
    if (success) {
      showToast('投票已删除', 'success');
      setPolls(getPolls());
    }
  };

  useEffect(() => {
    const refreshPolls = () => setPolls([...getPolls()]);
    
    refreshPolls();

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        refreshPolls();
      }
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'voting_polls' || e.key === null) {
        refreshPolls();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('storage', handleStorageChange);

    const interval = setInterval(refreshPolls, 1000);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('storage', handleStorageChange);
      clearInterval(interval);
    };
  }, []);

  const filteredPolls = polls.filter(poll => {
    const matchesSearch = poll.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          poll.description.toLowerCase().includes(searchQuery.toLowerCase());
    const isActive = new Date(poll.deadline) > new Date();
    const matchesStatus = 
      filterStatus === 'all' ||
      (filterStatus === 'active' && isActive) ||
      (filterStatus === 'ended' && !isActive);
    return matchesSearch && matchesStatus;
  });

  const activePolls = filteredPolls.filter(p => new Date(p.deadline) > new Date());
  const endedPolls = filteredPolls.filter(p => new Date(p.deadline) <= new Date());

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">📋 社区投票</h1>
              <p className="text-gray-600 mt-1">参与投票，表达你的观点</p>
            </div>
            <Link
              href="/create"
              className="px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors shadow-lg hover:shadow-xl text-center"
            >
              + 创建投票
            </Link>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-3 mb-4">
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="🔍 搜索投票标题或描述..."
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all bg-white"
            />
            <div className="flex gap-2">
              <button
                onClick={() => setFilterStatus('all')}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  filterStatus === 'all'
                    ? 'bg-blue-600 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-100'
                }`}
              >
                全部
              </button>
              <button
                onClick={() => setFilterStatus('active')}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  filterStatus === 'active'
                    ? 'bg-green-600 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-100'
                }`}
              >
                进行中
              </button>
              <button
                onClick={() => setFilterStatus('ended')}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  filterStatus === 'ended'
                    ? 'bg-gray-600 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-100'
                }`}
              >
                已结束
              </button>
            </div>
          </div>
          
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={handleExport}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200 transition-colors"
            >
              📤 导出数据
            </button>
            <button
              onClick={handleImport}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200 transition-colors"
            >
              📥 导入数据
            </button>
          </div>
        </div>

        {activePolls.length > 0 && (
          <div className="mb-8">
            <h2 className="text-lg sm:text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <span className="w-2 h-6 bg-green-500 rounded-full"></span>
              进行中的投票 ({activePolls.length})
            </h2>
            <div className="grid gap-4">
              {activePolls.map(poll => (
                <PollCard key={poll.id} poll={poll} onDelete={handleDelete} />
              ))}
            </div>
          </div>
        )}

        {endedPolls.length > 0 && (
          <div>
            <h2 className="text-lg sm:text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <span className="w-2 h-6 bg-gray-400 rounded-full"></span>
              已结束的投票 ({endedPolls.length})
            </h2>
            <div className="grid gap-4">
              {endedPolls.map(poll => (
                <PollCard key={poll.id} poll={poll} onDelete={handleDelete} />
              ))}
            </div>
          </div>
        )}

        {filteredPolls.length === 0 && (
          <div className="text-center py-16 bg-white rounded-xl border border-gray-200">
            <div className="text-6xl mb-4">{searchQuery || filterStatus !== 'all' ? '🔍' : '🗳️'}</div>
            <h3 className="text-xl font-semibold text-gray-700 mb-2">
              {searchQuery || filterStatus !== 'all' ? '没有找到匹配的投票' : '还没有投票'}
            </h3>
            <p className="text-gray-500 mb-6">
              {searchQuery || filterStatus !== 'all' 
                ? '请尝试调整搜索关键词或筛选条件'
                : '点击上方按钮创建第一个投票吧！'
              }
            </p>
            {!searchQuery && filterStatus === 'all' && (
              <Link
                href="/create"
                className="inline-block px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
              >
                创建投票
              </Link>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
