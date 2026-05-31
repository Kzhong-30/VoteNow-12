'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Poll, VoteOption } from '@/types';
import { getPoll, castVote, getUserVote } from '@/utils/storage';
import { getFingerprint } from '@/utils/fingerprint';
import { showToast } from '@/components/Toast';

function ResultBar({ 
  option, 
  totalVotes, 
  isWinner, 
  isVoted 
}: { 
  option: VoteOption; 
  totalVotes: number; 
  isWinner: boolean;
  isVoted: boolean;
}) {
  const percentage = totalVotes > 0 ? (option.votes / totalVotes) * 100 : 0;

  return (
    <div className={`p-3 sm:p-4 rounded-lg border-2 transition-all duration-300 ${
      isWinner ? 'bg-yellow-50 border-yellow-300' : 'bg-gray-50 border-gray-200'
    }`}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-gray-900 text-sm sm:text-base">{option.text}</span>
          {isVoted && (
            <span className="px-2 py-0.5 bg-blue-100 text-blue-600 text-xs rounded-full">
              我的选择
            </span>
          )}
          {isWinner && (
            <span className="px-2 py-0.5 bg-yellow-100 text-yellow-700 text-xs rounded-full">
              🏆 获胜
            </span>
          )}
        </div>
        <div className="text-sm text-gray-600">
          <span className="font-semibold text-gray-900">{percentage.toFixed(1)}%</span>
          <span className="ml-2">({option.votes} 票)</span>
        </div>
      </div>
      <div className="h-3 sm:h-4 bg-gray-200 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ease-out ${
            isWinner ? 'bg-gradient-to-r from-yellow-400 to-yellow-500' : 'bg-gradient-to-r from-blue-400 to-blue-500'
          }`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

export default function PollDetail() {
  const params = useParams();
  const router = useRouter();
  const [poll, setPoll] = useState<Poll | null>(null);
  const [selectedOptions, setSelectedOptions] = useState<string[]>([]);
  const [userFingerprint, setUserFingerprint] = useState('');
  const [hasVoted, setHasVoted] = useState(false);
  const [userVote, setUserVote] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const isEnded = poll ? new Date(poll.deadline) < new Date() : true;
  const totalVotes = poll?.options.reduce((sum, o) => sum + o.votes, 0) || 0;
  const maxVotes = Math.max(...(poll?.options.map(o => o.votes) || [0]));

  useEffect(() => {
    const init = async () => {
      const fp = await getFingerprint();
      setUserFingerprint(fp);

      const pollData = getPoll(params.id as string);
      if (!pollData) {
        router.push('/');
        return;
      }
      setPoll(pollData);

      const vote = getUserVote(pollData.id, fp);
      if (vote) {
        setHasVoted(true);
        setUserVote(vote.optionIds);
      }

      setLoading(false);
    };
    init();
  }, [params.id, router]);

  useEffect(() => {
    if (!poll) return;

    const refreshData = () => {
      const updatedPoll = getPoll(poll.id);
      if (updatedPoll) {
        setPoll({ ...updatedPoll });
      }
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        refreshData();
      }
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'voting_polls' || e.key === null) {
        refreshData();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('storage', handleStorageChange);

    const interval = setInterval(refreshData, 1000);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('storage', handleStorageChange);
      clearInterval(interval);
    };
  }, [poll?.id]);

  const handleOptionClick = (optionId: string) => {
    if (isEnded || hasVoted || !poll) return;

    if (poll.isMultiple) {
      setSelectedOptions(prev =>
        prev.includes(optionId)
          ? prev.filter(id => id !== optionId)
          : [...prev, optionId]
      );
    } else {
      setSelectedOptions([optionId]);
    }
  };

  const handleSubmitVote = () => {
    if (selectedOptions.length === 0) {
      showToast('请至少选择一个选项', 'error');
      return;
    }

    const success = castVote(poll!.id, selectedOptions, userFingerprint);
    if (success) {
      setHasVoted(true);
      setUserVote(selectedOptions);
      showToast('投票成功', 'success');
      
      const updatedPoll = getPoll(poll!.id);
      if (updatedPoll) {
        setPoll({ ...updatedPoll });
      }
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-xl text-gray-600">加载中...</div>
      </main>
    );
  }

  if (!poll) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4">😕</div>
          <h2 className="text-xl font-semibold text-gray-700 mb-2">投票不存在</h2>
          <Link href="/" className="text-blue-600 hover:underline">返回首页</Link>
        </div>
      </main>
    );
  }

  const showResults = hasVoted || isEnded;

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8">
      <div className="max-w-2xl mx-auto px-4">
        <Link
          href="/"
          className="inline-flex items-center mb-6 px-4 py-2 bg-white rounded-lg shadow hover:shadow-md transition-shadow"
        >
          ← 返回列表
        </Link>

        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
          <div className="p-4 sm:p-6 border-b border-gray-100">
            <div className="flex items-start justify-between mb-3 gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900">{poll.title}</h1>
              <span className={`px-2 sm:px-3 py-1 text-xs sm:text-sm font-medium rounded-full whitespace-nowrap ${
                isEnded ? 'bg-gray-200 text-gray-600' : 'bg-green-100 text-green-700'
              }`}>
                {isEnded ? '已结束' : '进行中'}
              </span>
            </div>
            <p className="text-gray-600 mb-4 text-sm sm:text-base">{poll.description}</p>
            <div className="flex flex-wrap gap-2 sm:gap-4 text-xs sm:text-sm text-gray-500">
              <span>👥 {poll.participantCount} 人参与</span>
              <span>📊 {poll.isMultiple ? '多选' : '单选'}</span>
              <span>🕐 截止: {new Date(poll.deadline).toLocaleString('zh-CN')}</span>
              {poll.isAnonymous && <span>🎭 匿名投票</span>}
            </div>
          </div>

          <div className="p-4 sm:p-6">
            {showResults ? (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-gray-800 mb-4">投票结果</h2>
                {poll.options.map(option => (
                  <ResultBar
                    key={option.id}
                    option={option}
                    totalVotes={totalVotes}
                    isWinner={option.votes === maxVotes && maxVotes > 0}
                    isVoted={userVote.includes(option.id)}
                  />
                ))}
                <div className="mt-6 p-4 bg-blue-50 rounded-lg text-center">
                  <p className="text-blue-700">
                    总票数: <span className="font-semibold">{totalVotes}</span>
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-gray-800 mb-4">
                  请选择{poll.isMultiple ? '（可多选）' : '（单选）'}
                </h2>
                <div className="space-y-3">
                  {poll.options.map(option => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => handleOptionClick(option.id)}
                      className={`w-full p-4 text-left rounded-lg border-2 transition-all ${
                        selectedOptions.includes(option.id)
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                          selectedOptions.includes(option.id)
                            ? 'border-blue-500 bg-blue-500'
                            : 'border-gray-300'
                        }`}>
                          {selectedOptions.includes(option.id) && (
                            <div className="w-2 h-2 bg-white rounded-full" />
                          )}
                        </div>
                        <span className="font-medium text-gray-900">{option.text}</span>
                      </div>
                    </button>
                  ))}
                </div>
                <button
                  onClick={handleSubmitVote}
                  disabled={selectedOptions.length === 0}
                  className="w-full mt-6 px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  提交投票
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
