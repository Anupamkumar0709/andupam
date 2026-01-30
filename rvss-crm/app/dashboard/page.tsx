"use client";

import { useRouter } from 'next/navigation';
import React, { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { CheckCircle, Clock, AlertTriangle, TrendingUp, Phone, CreditCard, Settings, Users, Calendar, Bell, Edit2, Trash2, RotateCcw, AlertCircle, Info, X, Home, ChevronRight, Activity, LogOut } from 'lucide-react';

interface TodoTask {
  id: number;
  title: string;
  assigned_to: string;
  due_time: string;
  status: string;
  priority: string;
  task_date: string;
}

interface Lead {
  id: number;
  customer_name: string;
  product: string;
  followup_date: string;
  interest_level: string;
  phone: string;
  status: string;
}

interface Payment {
  id: number;
  customer_name: string;
  pending_amount: number;
  payment_date: string;
  status: string;
}

interface Service {
  id: number;
  customer_name: string;
  device_name: string;
  issue_type: string;
  status: string;
  date_received: string;
}

interface AMC {
  id: number;
  customer_name: string;
  product_service: string;
  contract_end_date: string;
  status: string;
}

interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error' | 'warning' | 'info';
}

interface ConfirmModal {
  isOpen: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  type: 'danger' | 'warning' | 'info';
}

export default function DashboardPage() {
  // ========== ALL HOOKS AT THE TOP ==========
  const { user, loading: authLoading, signOut } = useAuth();
  const authRouter = useRouter();
  const supabase = createClient();
  const router = useRouter();
  
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confirmModal, setConfirmModal] = useState<ConfirmModal>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => { },
    type: 'info'
  });
  
  const [todayTasks, setTodayTasks] = useState<TodoTask[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [amcContracts, setAmcContracts] = useState<AMC[]>([]);
  
  const [stats, setStats] = useState({
    totalLeads: 0,
    hotLeads: 0,
    pendingPaymentTotal: 0,
    activeAMC: 0,
    pendingTasks: 0,
    completedTasks: 0,
    devicesInRepair: 0,
    devicesReady: 0
  });

  // ========== ALL useEffect HOOKS TOGETHER ==========
  
  // Auth redirect effect
  useEffect(() => {
    if (!authLoading && !user) {
      authRouter.push('/login');
    }
  }, [user, authLoading, authRouter]);

  // Fetch data effect
  useEffect(() => {
    if (user) {
      fetchAllData();
    }
  }, [user]);

  // ========== ALL FUNCTIONS ==========
  
  const showToast = (message: string, type: 'success' | 'error' | 'warning' | 'info' = 'info') => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(toast => toast.id !== id)), 5000);
  };

  const showConfirmDialog = (title: string, message: string, onConfirm: () => void, type: 'danger' | 'warning' | 'info' = 'warning') => {
    setConfirmModal({
      isOpen: true,
      title,
      message,
      onConfirm,
      type
    });
  };

  const closeConfirmModal = () => {
    setConfirmModal({
      isOpen: false,
      title: '',
      message: '',
      onConfirm: () => { },
      type: 'info'
    });
  };

  const handleConfirm = () => {
    confirmModal.onConfirm();
    closeConfirmModal();
  };

  const fetchAllData = async () => {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        showToast('Please login to continue', 'error');
        setTimeout(() => router.push('/login'), 2000);
        return;
      }

      const today = new Date().toISOString().split('T')[0];

      // Fetch today's tasks
      const { data: tasksData } = await supabase
        .from('daily_tasks')
        .select('*')
        .eq('user_id', user.id)
        .eq('deleted', false)
        .eq('task_date', today)
        .order('due_time', { ascending: true })
        .limit(6);

      // Fetch upcoming leads (next 3 days)
      const threeDaysLater = new Date();
      threeDaysLater.setDate(threeDaysLater.getDate() + 3);
      const { data: leadsData } = await supabase
        .from('leads')
        .select('*')
        .eq('user_id', user.id)
        .eq('deleted', false)
        .in('status', ['New', 'Follow-up Scheduled', 'Negotiation'])
        .lte('followup_date', threeDaysLater.toISOString().split('T')[0])
        .order('followup_date', { ascending: true })
        .limit(5);

      // Fetch pending payments
      const { data: paymentsData } = await supabase
        .from('payments')
        .select('*')
        .eq('user_id', user.id)
        .eq('deleted', false)
        .in('status', ['Pending', 'Partial'])
        .order('payment_date', { ascending: true })
        .limit(5);

      // Fetch active service devices
      const { data: servicesData } = await supabase
        .from('service_devices')
        .select('*')
        .eq('user_id', user.id)
        .eq('deleted', false)
        .in('status', ['Received', 'Under Checking', 'In Repair'])
        .order('date_received', { ascending: false })
        .limit(5);

      // Fetch expiring AMC contracts (next 30 days)
      const thirtyDaysLater = new Date();
      thirtyDaysLater.setDate(thirtyDaysLater.getDate() + 30);
      const { data: amcData } = await supabase
        .from('amc_contracts')
        .select('*')
        .eq('user_id', user.id)
        .eq('deleted', false)
        .eq('status', 'Active')
        .lte('contract_end_date', thirtyDaysLater.toISOString().split('T')[0])
        .order('contract_end_date', { ascending: true })
        .limit(5);

      // Fetch stats counts
      const { count: totalLeadsCount } = await supabase
        .from('leads')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('deleted', false);

      const { count: hotLeadsCount } = await supabase
        .from('leads')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('deleted', false)
        .eq('interest_level', 'Hot');

      const { count: activeAMCCount } = await supabase
        .from('amc_contracts')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('deleted', false)
        .eq('status', 'Active');

      const { count: devicesInRepairCount } = await supabase
        .from('service_devices')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('deleted', false)
        .in('status', ['Under Checking', 'In Repair']);

      const { count: devicesReadyCount } = await supabase
        .from('service_devices')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('deleted', false)
        .eq('status', 'Ready for Delivery');

      // Calculate derived stats
      const pendingPaymentTotal = paymentsData?.reduce((sum, p) => sum + (p.pending_amount || 0), 0) || 0;
      const pendingTasksCount = tasksData?.filter(t => t.status !== 'Completed').length || 0;
      const completedTasksCount = tasksData?.filter(t => t.status === 'Completed').length || 0;

      // Update state
      setTodayTasks(tasksData || []);
      setLeads(leadsData || []);
      setPayments(paymentsData || []);
      setServices(servicesData || []);
      setAmcContracts(amcData || []);

      setStats({
        totalLeads: totalLeadsCount || 0,
        hotLeads: hotLeadsCount || 0,
        pendingPaymentTotal,
        activeAMC: activeAMCCount || 0,
        pendingTasks: pendingTasksCount,
        completedTasks: completedTasksCount,
        devicesInRepair: devicesInRepairCount || 0,
        devicesReady: devicesReadyCount || 0
      });

      showToast('Dashboard data loaded successfully', 'success');

    } catch (error: any) {
      console.error('Dashboard fetch error:', error);
      showToast(error?.message || 'Failed to load dashboard data', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleTaskStatusToggle = async (taskId: number, currentStatus: string, taskTitle: string) => {
    try {
      const newStatus = currentStatus === 'Completed' ? 'Pending' : 'Completed';
      const { error } = await supabase
        .from('daily_tasks')
        .update({
          status: newStatus,
          completed_at: newStatus === 'Completed' ? new Date().toISOString() : null
        })
        .eq('id', taskId);

      if (error) throw error;

      showToast(`Task "${taskTitle}" marked as ${newStatus}`, 'success');
      fetchAllData();
    } catch (error) {
      showToast('Failed to update task status', 'error');
    }
  };

  const handleQuickDelete = (table: string, id: number, itemName: string) => {
    showConfirmDialog(
      'Move to Trash?',
      `Are you sure you want to move "${itemName}" to trash? You can restore it within 7 days.`,
      async () => {
        try {
          const { error } = await supabase
            .from(table)
            .update({ deleted: true, deleted_at: new Date().toISOString() })
            .eq('id', id);

          if (error) throw error;

          showToast(`"${itemName}" moved to trash successfully`, 'success');
          fetchAllData();
        } catch (error) {
          showToast('Failed to delete item', 'error');
        }
      },
      'danger'
    );
  };

  const getInterestColor = (level: string) => {
    const colors: Record<string, string> = {
      'Hot': 'bg-red-100 text-red-700 border-red-300',
      'Warm': 'bg-orange-100 text-orange-700 border-orange-300',
      'Cold': 'bg-blue-100 text-blue-700 border-blue-300'
    };
    return colors[level] || 'bg-gray-100 text-gray-700';
  };

  const getPriorityColor = (priority: string) => {
    const colors: Record<string, string> = {
      'Urgent': 'border-l-4 border-red-600 bg-red-50',
      'High': 'border-l-4 border-red-500 bg-red-50',
      'Medium': 'border-l-4 border-yellow-500 bg-yellow-50',
      'Low': 'border-l-4 border-blue-500 bg-blue-50'
    };
    return colors[priority] || '';
  };

  const getDaysOverdue = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    const diffTime = today.getTime() - date.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const getDaysUntilExpiry = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    const diffTime = date.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const getCurrentDateTime = () => {
    const now = new Date();
    const options: Intl.DateTimeFormatOptions = {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    };
    return now.toLocaleDateString('en-IN', options);
  };

  // ========== CONDITIONAL RENDERS ==========
  
  if (authLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-gray-50 to-slate-100 flex items-center justify-center">
        <div className="text-center">
          <div className="relative">
            <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-slate-600 mx-auto"></div>
          </div>
          <p className="mt-6 text-lg font-semibold text-slate-700">Verifying access...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-gray-50 to-slate-100 flex items-center justify-center">
        <div className="text-center">
          <div className="relative">
            <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-slate-600 mx-auto"></div>
            <div className="animate-ping absolute inset-0 rounded-full h-16 w-16 border-4 border-slate-300 mx-auto"></div>
          </div>
          <p className="mt-6 text-lg font-semibold text-slate-700">Loading Dashboard...</p>
          <p className="text-sm text-slate-500 mt-2">Please wait while we fetch your data</p>
        </div>
      </div>
    );
  }

  // ========== MAIN JSX RETURN ==========
  
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-gray-50 to-slate-100">
      <style jsx global>{`
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideInRight { from { opacity: 0; transform: translateX(100px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes slideInDown { from { opacity: 0; transform: translateY(-20px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes scaleIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
        .animate-fade-in { animation: fadeIn 0.15s ease-out; }
        .animate-slide-in-right { animation: slideInRight 0.3s ease-out; }
        .animate-slide-in-down { animation: slideInDown 0.3s ease-out; }
        .animate-scale-in { animation: scaleIn 0.2s ease-out; }
      `}</style>

      {/* Toast Notifications */}
      <div className="fixed top-4 right-4 z-[100] space-y-3 max-w-md">
        {toasts.map((toast) => (
          <div key={toast.id} className={`flex items-start gap-3 px-5 py-4 rounded-xl shadow-2xl animate-slide-in-right border-l-4 ${toast.type === 'success' ? 'bg-green-50 border-green-500 text-green-900' :
            toast.type === 'error' ? 'bg-red-50 border-red-500 text-red-900' :
              toast.type === 'warning' ? 'bg-yellow-50 border-yellow-500 text-yellow-900' :
                'bg-blue-50 border-blue-500 text-blue-900'
            }`}>
            <div className="flex-shrink-0 mt-0.5">
              {toast.type === 'success' && (
                <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center">
                  <CheckCircle size={16} className="text-white" />
                </div>
              )}
              {toast.type === 'error' && (
                <div className="w-6 h-6 bg-red-500 rounded-full flex items-center justify-center">
                  <AlertCircle size={16} className="text-white" />
                </div>
              )}
              {toast.type === 'warning' && (
                <div className="w-6 h-6 bg-yellow-500 rounded-full flex items-center justify-center">
                  <AlertTriangle size={16} className="text-white" />
                </div>
              )}
              {toast.type === 'info' && (
                <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center">
                  <Info size={16} className="text-white" />
                </div>
              )}
            </div>
            <p className="flex-1 text-sm font-medium leading-relaxed">{toast.message}</p>
            <button onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}
              className="flex-shrink-0 hover:opacity-70 transition">
              <X size={18} />
            </button>
          </div>
        ))}
      </div>

      {/* Confirmation Modal */}
      {confirmModal.isOpen && (
        <>
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[90] animate-fade-in" onClick={closeConfirmModal} />
          <div className="fixed inset-0 flex items-center justify-center p-4 z-[95] pointer-events-none">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full pointer-events-auto animate-scale-in">
              <div className={`p-6 rounded-t-2xl ${confirmModal.type === 'danger' ? 'bg-gradient-to-r from-red-500 to-red-600' :
                confirmModal.type === 'warning' ? 'bg-gradient-to-r from-yellow-500 to-yellow-600' :
                  'bg-gradient-to-r from-blue-500 to-blue-600'
                }`}>
                <div className="flex items-center gap-3 text-white">
                  {confirmModal.type === 'danger' && <AlertCircle size={28} />}
                  {confirmModal.type === 'warning' && <AlertTriangle size={28} />}
                  {confirmModal.type === 'info' && <Info size={28} />}
                  <h3 className="text-xl font-bold">{confirmModal.title}</h3>
                </div>
              </div>
              <div className="p-6">
                <p className="text-gray-700 text-base leading-relaxed mb-6">{confirmModal.message}</p>
                <div className="flex gap-3">
                  <button onClick={handleConfirm}
                    className={`flex-1 px-5 py-3 rounded-xl font-semibold text-white transition-all shadow-lg hover:shadow-xl ${confirmModal.type === 'danger' ? 'bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700' :
                      confirmModal.type === 'warning' ? 'bg-gradient-to-r from-yellow-500 to-yellow-600 hover:from-yellow-600 hover:to-yellow-700' :
                        'bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700'
                      }`}>
                    Confirm
                  </button>
                  <button onClick={closeConfirmModal}
                    className="flex-1 px-5 py-3 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl font-semibold transition-all">
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Main Content */}
      <div className="p-4 md:p-6">
        <div className="max-w-7xl mx-auto">

          {/* HEADER SECTION */}
          <div className="bg-gradient-to-r from-slate-700 via-slate-600 to-slate-700 rounded-2xl shadow-xl p-6 md:p-8 mb-6 relative overflow-hidden border border-slate-600/30">
            <div className="absolute inset-0 opacity-5">
              <div className="absolute top-0 right-0 w-96 h-96 bg-white rounded-full translate-x-1/2 -translate-y-1/2"></div>
              <div className="absolute bottom-0 left-0 w-96 h-96 bg-white rounded-full -translate-x-1/2 translate-y-1/2"></div>
            </div>

            <div className="relative z-10">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                  <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-white leading-tight mb-1">
                    Dashboard
                  </h1>
                  <p className="text-slate-200 text-base md:text-lg font-medium">
                    Right Vision Security System
                  </p>
                  <div className="flex flex-wrap items-center gap-3 mt-3 text-sm">
                    <div className="flex items-center gap-2 bg-white/10 backdrop-blur-sm px-3 py-1.5 rounded-lg border border-white/10">
                      <Calendar size={16} className="text-slate-200" />
                      <span className="text-white font-medium">{getCurrentDateTime()}</span>
                    </div>
                    <div className="flex items-center gap-2 bg-white/10 backdrop-blur-sm px-3 py-1.5 rounded-lg border border-white/10">
                      <Clock size={16} className="text-slate-200" />
                      <span className="text-white font-medium">{new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={() => { showToast('Refreshing dashboard data...', 'info'); fetchAllData(); }}
                    className="flex items-center gap-2 px-5 py-3 bg-white/10 backdrop-blur-sm hover:bg-white/20 text-white rounded-xl shadow-lg transition-all font-semibold hover:shadow-xl hover:scale-105 border border-white/10">
                    <RotateCcw size={20} />
                    <span className="hidden sm:inline">Refresh</span>
                  </button>
                  
                  <button
                    onClick={signOut}
                    className="flex items-center gap-2 px-5 py-3 bg-red-500/90 backdrop-blur-sm hover:bg-red-600 text-white rounded-xl shadow-lg transition-all font-semibold hover:shadow-xl hover:scale-105 border border-red-400/20">
                    <LogOut size={20} />
                    <span className="hidden sm:inline">Logout</span>
                  </button>
                </div>
              </div>

              {/* Stats Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">
                <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/10 hover:bg-white/15 transition-all">
                  <p className="text-slate-200 text-xs font-medium mb-1">Total Leads</p>
                  <p className="text-3xl font-bold text-white">{stats.totalLeads}</p>
                </div>
                <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/10 hover:bg-white/15 transition-all">
                  <p className="text-slate-200 text-xs font-medium mb-1">Hot Leads</p>
                  <p className="text-3xl font-bold text-white">{stats.hotLeads}</p>
                </div>
                <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/10 hover:bg-white/15 transition-all">
                  <p className="text-slate-200 text-xs font-medium mb-1">Pending Tasks</p>
                  <p className="text-3xl font-bold text-white">{stats.pendingTasks}</p>
                </div>
                <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/10 hover:bg-white/15 transition-all">
                  <p className="text-slate-200 text-xs font-medium mb-1">Active AMC</p>
                  <p className="text-3xl font-bold text-white">{stats.activeAMC}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Today's To-Do List */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <CheckCircle size={24} className="text-slate-600" />
                Today's To-Do List
                <span className="text-sm font-normal text-slate-500">({stats.pendingTasks} pending, {stats.completedTasks} done)</span>
              </h2>
              <button onClick={() => router.push('/todolist')} className="text-sm text-slate-600 hover:text-slate-800 font-medium hover:underline">
                View All →
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {todayTasks.length === 0 ? (
                <div className="bg-white rounded-xl p-8 text-center shadow-sm border border-slate-200">
                  <Calendar size={48} className="mx-auto mb-3 opacity-30 text-slate-400" />
                  <p className="text-slate-500">No tasks for today</p>
                  <button onClick={() => router.push('/todolist')} className="mt-3 text-slate-600 hover:text-slate-800 text-sm font-medium hover:underline">
                    Add Task →
                  </button>
                </div>
              ) : (
                todayTasks.map((task) => (
                  <div key={task.id} className={`bg-white rounded-xl p-4 shadow-sm border border-slate-200 ${getPriorityColor(task.priority)} ${task.status === 'Completed' ? 'opacity-60' : ''
                    } hover:shadow-md transition-shadow`}>
                    <div className="flex items-center justify-between">
                      <div className="flex-1 flex items-center gap-3">
                        <input type="checkbox" checked={task.status === 'Completed'}
                          onChange={() => handleTaskStatusToggle(task.id, task.status, task.title)}
                          className="w-5 h-5 text-green-600 rounded cursor-pointer" />
                        <div className="flex-1">
                          <h3 className={`font-medium ${task.status === 'Completed' ? 'line-through text-slate-500' : 'text-slate-900'}`}>
                            {task.title}
                          </h3>
                          <div className="flex items-center gap-4 mt-1 text-xs text-slate-600">
                            <span className="flex items-center gap-1">
                              <Users size={12} />
                              {task.assigned_to || 'Unassigned'}
                            </span>
                            {task.due_time && (
                              <span className="flex items-center gap-1">
                                <Clock size={12} />
                                {task.due_time}
                              </span>
                            )}
                            {task.priority === 'Urgent' && <span className="text-red-600 font-medium flex items-center gap-1"><AlertCircle size={12} /> Urgent</span>}
                            {task.priority === 'High' && <span className="text-red-600 font-medium">High Priority</span>}
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => router.push('/todolist')}
                          className="text-slate-600 hover:text-slate-800 p-1.5 rounded-lg hover:bg-slate-50 transition" title="Edit">
                          <Edit2 size={16} />
                        </button>
                        <button onClick={() => handleQuickDelete('daily_tasks', task.id, task.title)}
                          className="text-red-600 hover:text-red-800 p-1.5 rounded-lg hover:bg-red-50 transition" title="Delete">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Business Overview */}
          <div className="mb-6">
            <h2 className="text-xl font-bold text-slate-800 mb-3 flex items-center gap-2">
              <TrendingUp size={24} className="text-slate-600" />
              Business Overview
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-gradient-to-br from-slate-600 to-slate-700 rounded-xl p-5 shadow-lg text-white cursor-pointer hover:scale-105 transition-transform border border-slate-500/20"
                onClick={() => router.push('/leads')}>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm opacity-90 font-medium">Total Leads</p>
                  <Users size={24} />
                </div>
                <p className="text-4xl font-bold">{stats.totalLeads}</p>
                <div className="flex items-center gap-2 mt-2 text-sm">
                  <TrendingUp size={16} />
                  <span className="opacity-90">{stats.hotLeads} hot leads</span>
                </div>
              </div>

              <div className="bg-gradient-to-br from-rose-500 to-rose-600 rounded-xl p-5 shadow-lg text-white cursor-pointer hover:scale-105 transition-transform"
                onClick={() => router.push('/leads')}>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm opacity-90 font-medium">Hot Leads</p>
                  <Phone size={24} />
                </div>
                <p className="text-4xl font-bold">{stats.hotLeads}</p>
                <p className="text-sm opacity-90 mt-2">Need immediate follow-up</p>
              </div>

              <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-xl p-5 shadow-lg text-white cursor-pointer hover:scale-105 transition-transform"
                onClick={() => router.push('/payment')}>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm opacity-90 font-medium">Pending Payments</p>
                  <CreditCard size={24} />
                </div>
                <p className="text-4xl font-bold">₹{(stats.pendingPaymentTotal / 1000).toFixed(0)}K</p>
                <p className="text-sm opacity-90 mt-2">{payments.length} customers</p>
              </div>

              <div className="bg-gradient-to-br from-amber-500 to-amber-600 rounded-xl p-5 shadow-lg text-white cursor-pointer hover:scale-105 transition-transform"
                onClick={() => router.push('/amc')}>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm opacity-90 font-medium">Active AMC</p>
                  <Settings size={24} />
                </div>
                <p className="text-4xl font-bold">{stats.activeAMC}</p>
                <p className="text-sm opacity-90 mt-2">Under maintenance</p>
              </div>
            </div>
          </div>

          {/* Follow-ups and Payments */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                  <Phone size={24} className="text-slate-600" />
                  Follow-ups Due
                </h2>
                <button onClick={() => router.push('/leads')} className="text-sm text-slate-600 hover:text-slate-800 font-medium hover:underline">
                  View All →
                </button>
              </div>
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden min-h-[200px]">
                {leads.length === 0 ? (
                  <div className="p-8 text-center">
                    <Phone size={48} className="mx-auto mb-3 opacity-30 text-slate-400" />
                    <p className="text-slate-500">No follow-ups scheduled</p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {leads.slice(0, 3).map((lead) => (
                      <div key={lead.id} className="p-4 hover:bg-slate-50 cursor-pointer transition" onClick={() => router.push('/leads')}>
                        <div className="flex items-center justify-between mb-2">
                          <h3 className="font-semibold text-slate-900">{lead.customer_name}</h3>
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${getInterestColor(lead.interest_level)}`}>
                            {lead.interest_level}
                          </span>
                        </div>
                        <p className="text-sm text-slate-600 mb-2">{lead.product}</p>
                        <p className="text-xs text-slate-500 flex items-center gap-1">
                          <Calendar size={12} />
                          {lead.followup_date}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                  <CreditCard size={24} className="text-slate-600" />
                  Pending Payments
                </h2>
                <button onClick={() => router.push('/payment')} className="text-sm text-slate-600 hover:text-slate-800 font-medium hover:underline">
                  View All →
                </button>
              </div>
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden min-h-[200px]">
                {payments.length === 0 ? (
                  <div className="p-8 text-center">
                    <CreditCard size={48} className="mx-auto mb-3 opacity-30 text-slate-400" />
                    <p className="text-slate-500">No pending payments</p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {payments.slice(0, 3).map((payment) => {
                      const daysOverdue = getDaysOverdue(payment.payment_date);
                      return (
                        <div key={payment.id} className="p-4 hover:bg-slate-50 cursor-pointer transition" onClick={() => router.push('/payment')}>
                          <div className="flex items-center justify-between mb-2">
                            <h3 className="font-semibold text-slate-900">{payment.customer_name}</h3>
                            <span className="text-lg font-bold text-red-600">₹{payment.pending_amount?.toLocaleString('en-IN') || 0}</span>
                          </div>
                          <div className="flex items-center gap-4 text-xs text-slate-600">
                            <span>Since: {payment.payment_date}</span>
                            {daysOverdue > 0 && <span className="text-red-600 font-medium flex items-center gap-1"><Clock size={12} /> {daysOverdue} days</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Alerts */}
          <div>
            <h2 className="text-xl font-bold text-slate-800 mb-3 flex items-center gap-2">
              <Bell size={24} className="text-slate-600" />
              Alerts & Reminders
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {amcContracts.length === 0 && payments.filter(p => getDaysOverdue(p.payment_date) > 10).length === 0 && stats.pendingTasks <= 3 ? (
                <div className="col-span-full p-8 text-center bg-white rounded-xl border border-slate-200 shadow-sm">
                  <CheckCircle size={48} className="mx-auto mb-3 opacity-30 text-emerald-500" />
                  <p className="text-slate-500 font-medium">No urgent alerts at the moment</p>
                  <p className="text-xs text-slate-400 mt-1">All systems running smoothly!</p>
                </div>
              ) : (
                <>
                  {amcContracts.slice(0, 4).map((amc) => {
                    const daysUntil = getDaysUntilExpiry(amc.contract_end_date);
                    const severity = daysUntil <= 7 ? 'high' : daysUntil <= 15 ? 'medium' : 'low';
                    const bgColor = severity === 'high' ? 'bg-red-50 border-red-200 text-red-800' :
                      severity === 'medium' ? 'bg-orange-50 border-orange-200 text-orange-800' :
                        'bg-blue-50 border-blue-200 text-blue-800';

                    return (
                      <div key={amc.id} className={`p-4 rounded-xl border ${bgColor} cursor-pointer hover:shadow-md transition`}
                        onClick={() => router.push('/amc')}>
                        <div className="flex items-start gap-3">
                          <AlertTriangle size={20} className="flex-shrink-0 mt-0.5" />
                          <div className="flex-1">
                            <p className="font-medium">{amc.customer_name} AMC expiring in {daysUntil} days</p>
                            <p className="text-xs mt-1 opacity-75">Expiry: {amc.contract_end_date}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}