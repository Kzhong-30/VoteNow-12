'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Poll, VoteOption } from '@/types';
import { getPoll, updatePoll, generateId } from '@/utils/storage';
import { showToast } from '@/components/Toast';
import { getInputDateTimeValue } from '@/utils/datetime';
import { confirmDialog } from '@/components/ConfirmDialog';

export default function EditPoll() {
  const params = useParams();
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [options, setOptions] = useState<VoteOption[]>([]);
  const [isMultiple, setIsMultiple] = useState(false);
  const [deadline, setDeadline] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [loading, setLoading] = useState(true);
  const [originalPoll, setOriginalPoll] = useState<Poll | null>(null);

  useEffect(() => {
    const poll = getPoll(params.id as string);
    if (!poll) {
      router.push('/');
      return;
    }

    setOriginalPoll(poll);
    setTitle(poll.title);
    setDescription(poll.description);
    setOptions(poll.options);
    setIsMultiple(poll.isMultiple);
    setDeadline(poll.deadline.slice(0, 16));
    setIsAnonymous(poll.isAnonymous);
    setLoading(false);
  }, [params.id, router]);

  const addOption = () => {
    if (options.length < 10) {
      setOptions([...options, { id: generateId(), text: '', votes: 0 }]);
    }
  };

  const removeOption = async (id: string) => {
    if (options.length > 2) {
      const option = options.find(o => o.id === id);
      if (option && option.votes > 0) {
        const confirmed = await confirmDialog({
          title: '删除选项',
          message: `该选项已有 ${option.votes} 票，删除后票数将丢失。确定要删除吗？`,
          confirmText: '删除',
          cancelText: '取消',
        });
        if (!confirmed) return;
      }
      setOptions(options.filter(o => o.id !== id));
    }
  };

  const updateOption = (id: string, text: string) => {
    setOptions(options.map(o => (o.id === id ? { ...o, text } : o)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!title.trim()) {
      showToast('请输入投票标题', 'error');
      return;
    }
    if (!deadline) {
      showToast('请选择截止时间', 'error');
      return;
    }
    const validOptions = options
      .map(o => ({ ...o, text: o.text.trim() }))
      .filter(o => o.text.length > 0);
    
    if (validOptions.length < 2) {
      showToast('请至少填写 2 个有效选项', 'error');
      return;
    }

    const confirmed = await confirmDialog({
      title: '保存修改',
      message: '确定要保存对投票的修改吗？',
      confirmText: '保存',
      cancelText: '取消',
    });

    if (!confirmed) return;

    const deadlineDate = new Date(deadline);
    const deadlineIso = deadlineDate.toISOString();

    const updatedPoll: Poll = {
      ...originalPoll!,
      title: title.trim(),
      description: description.trim(),
      options: validOptions,
      isMultiple,
      deadline: deadlineIso,
      isAnonymous,
    };

    updatePoll(updatedPoll);
    showToast('投票修改成功', 'success');
    router.push('/');
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-xl text-gray-600">加载中...</div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8">
      <div className="max-w-2xl mx-auto px-4">
        <div className="flex items-center mb-6">
          <Link
            href="/"
            className="mr-4 p-2 hover:bg-white rounded-lg transition-colors"
          >
            ← 返回
          </Link>
          <h1 className="text-2xl font-bold text-gray-900">编辑投票</h1>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-lg p-6 space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              投票标题 <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="请输入投票标题"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              投票描述
            </label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="请输入投票描述（可选）"
              rows={3}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all resize-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              投票选项 <span className="text-red-500">*</span>
              <span className="text-gray-400 font-normal ml-2">
                ({options.length}/10，至少 2 个)
              </span>
            </label>
            <div className="space-y-3">
              {options.map((option, index) => (
                <div key={option.id} className="flex items-center gap-3">
                  <span className="w-8 h-8 flex items-center justify-center bg-blue-100 text-blue-600 rounded-full text-sm font-medium">
                    {index + 1}
                  </span>
                  <input
                    type="text"
                    value={option.text}
                    onChange={e => updateOption(option.id, e.target.value)}
                    placeholder={`选项 ${index + 1}`}
                    className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                  />
                  {option.votes > 0 && (
                    <span className="text-sm text-gray-500 whitespace-nowrap">
                      ({option.votes} 票)
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeOption(option.id)}
                    disabled={options.length <= 2}
                    className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
            {options.length < 10 && (
              <button
                type="button"
                onClick={addOption}
                className="mt-4 px-4 py-2 text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors text-sm font-medium"
              >
                + 添加选项
              </button>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              投票模式
            </label>
            <div className="flex gap-4">
              <label className="flex items-center cursor-pointer">
                <input
                  type="radio"
                  checked={!isMultiple}
                  onChange={() => setIsMultiple(false)}
                  className="w-4 h-4 text-blue-600"
                />
                <span className="ml-2 text-gray-700">单选</span>
              </label>
              <label className="flex items-center cursor-pointer">
                <input
                  type="radio"
                  checked={isMultiple}
                  onChange={() => setIsMultiple(true)}
                  className="w-4 h-4 text-blue-600"
                />
                <span className="ml-2 text-gray-700">多选</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              截止时间 <span className="text-red-500">*</span>
            </label>
            <input
              type="datetime-local"
              value={deadline}
              onChange={e => setDeadline(e.target.value)}
              min={getInputDateTimeValue(new Date())}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
            />
          </div>

          <div>
            <label className="flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={e => setIsAnonymous(e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded"
              />
              <span className="ml-2 text-gray-700">允许匿名投票</span>
            </label>
          </div>

          <div className="flex gap-4 pt-4">
            <Link
              href="/"
              className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-colors text-center"
            >
              取消
            </Link>
            <button
              type="submit"
              className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors shadow-lg"
            >
              保存修改
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
