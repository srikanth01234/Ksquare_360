import { useCallback, useEffect, useState } from 'react';
import {
  Settings as SettingsIcon,
  Users,
  Shield,
  Building2,
  User,
  Plus,
  Search,
  Edit2,
  ChevronRight,
  Crown,
  HardHat,
  Wallet,
  CheckCircle2,
  UserCheck,
  UserX,
  ListFilter,
  KeyRound,
  History,
  Eye,
  EyeOff,
  Save,
  Upload,
  Clock,
  Phone,
  Mail,
  Briefcase,
  Database,
  Download,
  FileSpreadsheet,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDropdowns } from '../context/DropdownContext';
import { accountsApi, authApi, siteApi, expenseApi, paymentApi } from '../services/api';
import AccountForm, { prepareProfilePhoto } from '../components/AddUserModal';
import RoleForm from '../components/RoleForm';
import UserAvatar from '../components/UserAvatar';
import { ActivityList } from '../components/PerformedBy';
import DropdownManager from '../components/DropdownManager';

export default function Settings() {
  const { can, user, refresh, changePassword } = useAuth();
  const { getOptions } = useDropdowns();
  const admin = user?.role?.key === 'admin';
  const readUsers = can('users:view');
  const readRoles = can('roles:view');
  const canDropdowns = can('dropdowns:edit') || can('dropdowns:view') || admin;

  const settingsMenu = [
    readUsers && { id: 'users', label: 'User Management', icon: Users },
    canDropdowns && { id: 'dropdowns', label: 'Manage Dropdowns', icon: ListFilter },
    readRoles && { id: 'roles', label: 'Roles & Permissions', icon: Shield },
    { id: 'company', label: 'Company Details', icon: Building2 },
    { id: 'profile', label: 'My Profile', icon: User },
  ].filter(Boolean);

  const [selected, setSelected] = useState(settingsMenu[0]?.id || 'profile');
  const activeTab = settingsMenu.some((m) => m.id === selected)
    ? selected
    : settingsMenu[0]?.id || 'profile';

  const [users, setUsers] = useState([]);
  const [summary, setSummary] = useState({ total: 0, active: 0, inactive: 0, byRole: [] });
  const [roles, setRoles] = useState([]);
  const [metadata, setMetadata] = useState({ modules: {}, scoped: [] });
  const [sites, setSites] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('');
  const [dialog, setDialog] = useState(null);
  const [state, setState] = useState({ loading: true, error: '' });

  // My Profile state (Profile Info + Password + Login Activity in same tab)
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    username: user?.username || '',
    email: user?.email || '',
    phone: user?.phone || '',
    designation: user?.designation || '',
    bio: user?.bio || '',
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState({ text: '', type: '' });

  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showPwd, setShowPwd] = useState(false);
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdMsg, setPwdMsg] = useState({ text: '', type: '' });

  const [loginSessions, setLoginSessions] = useState([]);
  const [loadingActivity, setLoadingActivity] = useState(false);

  // Company Information & Backup state
  const [companyInfo, setCompanyInfo] = useState(() => {
    try {
      const saved = localStorage.getItem('ksquare_company_info');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      logo: '/logo.png',
      companyName: 'K SQUARE CONSTRUCTION',
      ownerName: 'R. Karthikeyan',
      phone: '+91 80567 59254',
      email: 'ksquareconstructiontn@gmail.com',
      gstNumber: '33AOKPV6473J1ZA',
      address: 'No 13/77 O, Lakshmi puram, Kurumbur\nNazareth Main Road, Thoothukudi - 628211',
    };
  });
  const [companyMsg, setCompanyMsg] = useState('');
  const [lastBackup, setLastBackup] = useState(() => {
    try {
      const saved = localStorage.getItem('ksquare_last_backup');
      if (saved) return JSON.parse(saved);
    } catch {}
    return { date: '24 Jul 2026', time: '10:30 AM', by: 'Admin' };
  });
  const [backupStatus, setBackupStatus] = useState('');

  const designationOptions = getOptions('masterData.employeeDesignations', [
    'Admin',
    'Manager',
    'Site Engineer',
    'Developer',
    'Project Manager',
    'Site Supervisor',
    'Quantity Surveyor',
  ]);

  useEffect(() => {
    if (user) {
      setProfileForm({
        name: user.name || '',
        username: user.username || '',
        email: user.email || '',
        phone: user.phone || '',
        designation: user.designation || '',
        bio: user.bio || '',
      });
    }
  }, [user]);

  const load = useCallback(async () => {
    setState({ loading: true, error: '' });
    const results = await Promise.allSettled([
      readUsers ? accountsApi.users() : null,
      readRoles ? accountsApi.roles() : null,
      admin ? siteApi.getAll() : null,
    ]);
    const [userResult, roleResult, siteResult] = results.map((item) => item.value);
    if (userResult) {
      setUsers(userResult.data || []);
      setSummary(userResult.summary || { total: 0, active: 0, inactive: 0, byRole: [] });
    }
    if (roleResult) {
      setRoles(roleResult.data || []);
      setMetadata({ modules: roleResult.modules || {}, scoped: roleResult.scoped || [] });
    }
    if (siteResult) setSites(siteResult.data || []);
    const failure = results.find((item) => item.status === 'rejected');
    setState({ loading: false, error: failure?.reason?.message || '' });
  }, [readUsers, readRoles, admin]);

  const loadLoginActivity = useCallback(async () => {
    try {
      setLoadingActivity(true);
      const res = await authApi.activity();
      setLoginSessions(res?.data || []);
    } catch (err) {
      console.warn('Could not fetch login activity:', err.message);
    } finally {
      setLoadingActivity(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (activeTab === 'profile') {
      loadLoginActivity();
    }
  }, [activeTab, loadLoginActivity]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMsg({ text: '', type: '' });
    try {
      await authApi.updateProfile(profileForm);
      await refresh(false);
      await load();
      setProfileMsg({ text: 'Profile updated successfully.', type: 'success' });
    } catch (err) {
      setProfileMsg({ text: err.message || 'Could not update profile.', type: 'error' });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleUploadMyPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfileMsg({ text: '', type: '' });
    try {
      const blob = await prepareProfilePhoto(file);
      await authApi.uploadMyPhoto(blob);
      await refresh(false);
      setProfileMsg({ text: 'Profile photo updated.', type: 'success' });
    } catch (err) {
      setProfileMsg({ text: err.message || 'Could not upload photo.', type: 'error' });
    }
  };

  const handleChangeMyPassword = async (e) => {
    e.preventDefault();
    setPwdMsg({ text: '', type: '' });
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setPwdMsg({ text: 'New passwords do not match.', type: 'error' });
      return;
    }
    setPwdSaving(true);
    try {
      await changePassword({
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword,
      });
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPwdMsg({ text: 'Password updated successfully.', type: 'success' });
      loadLoginActivity();
    } catch (err) {
      setPwdMsg({ text: err.message || 'Could not update password.', type: 'error' });
    } finally {
      setPwdSaving(false);
    }
  };

  const handleSaveCompanyInfo = (e) => {
    e.preventDefault();
    localStorage.setItem('ksquare_company_info', JSON.stringify(companyInfo));
    setCompanyMsg('Company details saved successfully.');
    setTimeout(() => setCompanyMsg(''), 3000);
  };

  const handleCompanyLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setCompanyMsg('Logo must be PNG or JPG up to 2MB.');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setCompanyInfo((prev) => ({ ...prev, logo: reader.result }));
    };
    reader.readAsDataURL(file);
  };

  const handleBackupDatabase = async () => {
    setBackupStatus('Creating backup...');
    try {
      const [sRes, eRes, pRes] = await Promise.allSettled([
        siteApi.getAll(),
        expenseApi.getAll({ limit: 500 }),
        paymentApi.getAll({ limit: 500 }),
      ]);
      const snapshot = {
        exportedAt: new Date().toISOString(),
        exportedBy: user?.name || 'Admin',
        companyInfo,
        sites: sRes.status === 'fulfilled' ? sRes.value?.data || sRes.value || [] : [],
        expenses: eRes.status === 'fulfilled' ? eRes.value?.data || eRes.value || [] : [],
        payments: pRes.status === 'fulfilled' ? pRes.value?.data || pRes.value || [] : [],
      };
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ksquare-backup-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);

      const now = new Date();
      const meta = {
        date: now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        time: now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        by: user?.name || 'Admin',
      };
      setLastBackup(meta);
      localStorage.setItem('ksquare_last_backup', JSON.stringify(meta));
      setBackupStatus('Database backup downloaded successfully.');
    } catch (err) {
      setBackupStatus(`Backup failed: ${err.message}`);
    }
  };

  const handleExportExcel = async () => {
    setBackupStatus('Preparing Excel export...');
    try {
      const res = await expenseApi.getAll({ limit: 500 });
      const list = res?.data || res || [];
      const headers = ['Date', 'Site', 'Category', 'Description', 'Supplier/Payee', 'Amount', 'Payment Status'];
      const rows = list.map((exp) => [
        exp.date ? new Date(exp.date).toLocaleDateString('en-IN') : '',
        `"${String(exp.siteName || '').replace(/"/g, '""')}"`,
        `"${String(exp.category || '').replace(/"/g, '""')}"`,
        `"${String(exp.description || '').replace(/"/g, '""')}"`,
        `"${String(exp.supplierName || '').replace(/"/g, '""')}"`,
        exp.amount || 0,
        exp.paymentStatus || 'Paid',
      ]);
      const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ksquare-data-export-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupStatus('Excel (CSV) export downloaded.');
    } catch (err) {
      setBackupStatus(`Export failed: ${err.message}`);
    }
  };

  const handleRestoreDatabase = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (parsed.companyInfo) {
          setCompanyInfo(parsed.companyInfo);
          localStorage.setItem('ksquare_company_info', JSON.stringify(parsed.companyInfo));
        }
        setBackupStatus(`Loaded backup file "${file.name}" (${parsed.sites?.length || 0} sites, ${parsed.expenses?.length || 0} expenses).`);
      } catch {
        setBackupStatus('Invalid backup JSON file.');
      }
    };
    reader.readAsText(file);
  };

  const filterQ = searchQuery.trim().toLowerCase();
  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      !filterQ ||
      String(u.name || '').toLowerCase().includes(filterQ) ||
      String(u.username || '').toLowerCase().includes(filterQ) ||
      String(u.email || '').toLowerCase().includes(filterQ) ||
      String(u.role?.name || '').toLowerCase().includes(filterQ);
    const matchesRole = !selectedRole || u.role?._id === selectedRole;
    return matchesSearch && matchesRole;
  });

  const roleOptions = [
    ...new Map(users.filter((u) => u.role).map((u) => [u.role._id, u.role])).values(),
  ];

  const headerMeta = {
    users: {
      title: 'User Management',
      subtitle: 'Add, edit and manage system users and their access.',
    },
    dropdowns: {
      title: 'Manage Dropdowns',
      subtitle: 'Customize dropdown options across all 8 modules in one place.',
    },
    roles: {
      title: 'Roles & Permissions',
      subtitle: 'Configure role access scopes and module permissions.',
    },
    company: {
      title: 'Company Details',
      subtitle: 'Organization profile and contact details for K Square.',
    },
    profile: {
      title: 'My Profile',
      subtitle: 'Edit your personal details, change password, and review login activity.',
    },
  }[activeTab] || { title: 'Settings', subtitle: '' };

  const getRoleBadgeStyle = (roleKey) => {
    if (roleKey === 'admin') return 'bg-purple-50 text-purple-700 border-purple-200/80';
    if (roleKey === 'manager') return 'bg-blue-50 text-blue-700 border-blue-200/80';
    return 'bg-amber-50 text-amber-800 border-amber-200/80';
  };

  const getRoleIcon = (roleKey) => {
    if (roleKey === 'admin') return Crown;
    if (roleKey === 'manager') return User;
    return HardHat;
  };

  return (
    <div className="p-5 md:p-8 space-y-6 w-full bg-[#f8fafc] min-h-[calc(100vh-4rem)]">
      {/* 1. Header Banner (Matching Screenshot UI) */}
      <div className="relative bg-white rounded-3xl border border-slate-100 p-6 md:p-7 shadow-sm overflow-hidden flex items-center justify-between">
        <div className="flex items-center gap-4 relative z-10">
          <div className="w-13 h-13 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 shadow-xs">
            <SettingsIcon size={26} />
          </div>
          <div>
            <div className="text-xs font-bold text-emerald-700 uppercase tracking-wide">
              Settings
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight mt-0.5">
              {headerMeta.title}
            </h1>
            <p className="text-xs md:text-sm text-slate-500 mt-0.5">{headerMeta.subtitle}</p>
          </div>
        </div>

        {/* Decorative Graphic */}
        <div className="absolute right-0 top-0 bottom-0 w-80 pointer-events-none opacity-25 flex items-end justify-end pr-6 pb-2">
          <svg width="220" height="110" viewBox="0 0 220 110" fill="none">
            <rect x="20" y="35" width="75" height="75" stroke="#10b981" strokeWidth="1.5" />
            <line x1="20" y1="60" x2="95" y2="60" stroke="#10b981" strokeWidth="1" />
            <line x1="20" y1="85" x2="95" y2="85" stroke="#10b981" strokeWidth="1" />
            <line x1="45" y1="35" x2="45" y2="110" stroke="#10b981" strokeWidth="1" />
            <line x1="70" y1="35" x2="70" y2="110" stroke="#10b981" strokeWidth="1" />
            <line x1="140" y1="10" x2="140" y2="110" stroke="#10b981" strokeWidth="2" />
            <line x1="100" y1="20" x2="200" y2="20" stroke="#10b981" strokeWidth="2" />
          </svg>
        </div>
      </div>

      {state.error && (
        <p role="alert" className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-xs font-bold text-rose-800">
          {state.error}
        </p>
      )}

      {/* 2. Main Content Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Settings Navigation Menu */}
        <div className="lg:col-span-3 bg-white rounded-3xl p-4 border border-slate-100 shadow-sm space-y-1.5">
          {settingsMenu.map((item) => {
            const ItemIcon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setSelected(item.id)}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl text-xs font-bold transition-all text-left cursor-pointer ${
                  isActive
                    ? 'bg-[#dcfce7] text-[#064e3b] shadow-2xs font-extrabold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <div className="flex items-center gap-3">
                  <ItemIcon size={17} className={isActive ? 'text-[#064e3b]' : 'text-slate-400'} />
                  <span>{item.label}</span>
                </div>
                <ChevronRight size={14} className={isActive ? 'text-[#064e3b]' : 'text-slate-400'} />
              </button>
            );
          })}
        </div>

        {/* Right Column */}
        <div className="lg:col-span-9">
          {/* TAB 1: USER MANAGEMENT */}
          {activeTab === 'users' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">
                  Users ({summary.total})
                </h2>
                {admin && (
                  <button
                    disabled={state.loading}
                    onClick={() => setDialog({ type: 'account' })}
                    className="flex items-center gap-2 bg-[#008744] hover:bg-[#00743a] text-white rounded-xl px-4 py-2 text-xs font-bold shadow-md shadow-emerald-800/20 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Plus size={15} />
                    <span>Add User</span>
                  </button>
                )}
              </div>

              {/* 3 Stat Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-[#f0fdf4] rounded-2xl p-4 border border-emerald-100/80 flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-700 flex items-center justify-center shrink-0">
                    <Users size={20} />
                  </div>
                  <div>
                    <div className="text-2xl font-black text-slate-900 leading-none">{summary.total}</div>
                    <div className="text-xs text-slate-500 font-medium mt-1">Total Users</div>
                  </div>
                </div>

                <div className="bg-[#ecfdf5] rounded-2xl p-4 border border-emerald-100/80 flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-700 flex items-center justify-center shrink-0">
                    <UserCheck size={20} />
                  </div>
                  <div>
                    <div className="text-2xl font-black text-slate-900 leading-none">{summary.active}</div>
                    <div className="text-xs text-slate-500 font-medium mt-1">Active</div>
                  </div>
                </div>

                <div className="bg-[#fff7ed] rounded-2xl p-4 border border-amber-100/80 flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-amber-500/10 text-amber-700 flex items-center justify-center shrink-0">
                    <UserX size={20} />
                  </div>
                  <div>
                    <div className="text-2xl font-black text-slate-900 leading-none">{summary.inactive}</div>
                    <div className="text-xs text-slate-500 font-medium mt-1">Inactive</div>
                  </div>
                </div>
              </div>

              {/* Search & Role Filter */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search by name, username, email or role..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>

                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value)}
                  className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none cursor-pointer"
                >
                  <option value="">All Roles</option>
                  {roleOptions.map((r) => (
                    <option key={r._id} value={r._id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Users List */}
              <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl overflow-hidden">
                {state.loading ? (
                  <div className="p-8 text-center text-xs font-semibold text-slate-400">Loading users…</div>
                ) : filteredUsers.length === 0 ? (
                  <div className="p-8 text-center text-xs font-semibold text-slate-400">No matching users found.</div>
                ) : (
                  filteredUsers.map((account) => {
                    const RoleIcon = getRoleIcon(account.role?.key);
                    return (
                      <div
                        key={account._id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-[210px]">
                          <UserAvatar name={account.name} photoUrl={account.photoUrl} size="lg" />
                          <div>
                            <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                              <span>{account.name}</span>
                              {account.username && (
                                <span className="text-[10px] font-mono text-slate-400">@{account.username}</span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400">{account.email}</div>
                          </div>
                        </div>

                        <div className="min-w-[120px]">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${getRoleBadgeStyle(
                              account.role?.key
                            )}`}
                          >
                            <RoleIcon size={12} />
                            <span>{account.role?.name || 'Unassigned'}</span>
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-xs font-medium text-slate-700 min-w-[110px]">
                          <Building2 size={14} className="text-slate-400" />
                          <span>
                            {account.role?.scope === 'all' ? 'All Sites' : `${account.sites?.length || 0} Assigned`}
                          </span>
                        </div>

                        <div className="min-w-[85px]">
                          {account.active ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              <span>Active</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200/60">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                              <span>Inactive</span>
                            </span>
                          )}
                        </div>

                        {admin && (
                          <div className="flex items-center gap-1.5 self-end sm:self-center">
                            <button
                              title="Edit User"
                              onClick={() => setDialog({ type: 'account', account })}
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-emerald-600 hover:border-emerald-200 hover:bg-emerald-50/50 transition-colors cursor-pointer"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              title="Reset Password"
                              onClick={() => setDialog({ type: 'reset', account })}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
                            >
                              Reset Password
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB 2: MANAGE DROPDOWNS */}
          {activeTab === 'dropdowns' && <DropdownManager />}

          {/* TAB 3: ROLES & PERMISSIONS */}
          {activeTab === 'roles' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Roles ({roles.length})</h2>
                  <p className="text-xs text-slate-500">Define module permissions for Managers, Engineers & Staff.</p>
                </div>
                {admin && (
                  <button
                    disabled={state.loading}
                    onClick={() => setDialog({ type: 'role' })}
                    className="flex items-center gap-2 bg-[#008744] hover:bg-[#00743a] text-white rounded-xl px-4 py-2 text-xs font-bold shadow-md shadow-emerald-800/20 cursor-pointer"
                  >
                    <Plus size={15} />
                    <span>Add Role</span>
                  </button>
                )}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {roles.map((role) => (
                  <div
                    key={role._id}
                    className="rounded-2xl border border-slate-200 p-4 flex flex-col justify-between gap-3 bg-slate-50/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-extrabold text-slate-900 text-sm">{role.name}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {role.permissions.length} permissions &bull;{' '}
                          {role.scope === 'all' ? 'All sites' : 'Assigned sites'}
                        </p>
                      </div>
                      {admin && role.key !== 'admin' && (
                        <button
                          onClick={() => setDialog({ type: 'role', role })}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Edit Permissions
                        </button>
                      )}
                    </div>
                    <details className="text-xs text-slate-600">
                      <summary className="cursor-pointer font-semibold text-emerald-700">
                        View permissions
                      </summary>
                      <ul className="mt-2 grid grid-cols-2 gap-1 text-[11px]">
                        {role.permissions.map((key) => (
                          <li key={key} className="truncate">
                            • {key.replace(':', ' · ')}
                          </li>
                        ))}
                      </ul>
                    </details>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: COMPANY DETAILS (Company Information + Backup & Export) */}
          {activeTab === 'company' && (
            <div className="space-y-6">
              {/* Company Information Form */}
              <form
                onSubmit={handleSaveCompanyInfo}
                className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-5"
              >
                <div className="border-b border-slate-100 pb-4">
                  <h2 className="text-lg font-extrabold text-slate-900">Company Information</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Update your company details that will appear on invoices and documents.
                  </p>
                </div>

                {companyMsg && (
                  <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700">
                    {companyMsg}
                  </div>
                )}

                {/* Company Logo */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200 flex items-center justify-center p-2 overflow-hidden shrink-0">
                      <img
                        src={companyInfo.logo || '/logo.png'}
                        alt="K Square Logo"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">Company Logo</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">K Square Logo</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">PNG, JPG up to 2MB</div>
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer self-start sm:self-auto shadow-2xs">
                    <Upload size={14} />
                    <span>Change Logo</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      onChange={handleCompanyLogoUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">
                      Company Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={companyInfo.companyName}
                      onChange={(e) => setCompanyInfo({ ...companyInfo, companyName: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-bold focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">
                      Owner Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={companyInfo.ownerName}
                      onChange={(e) => setCompanyInfo({ ...companyInfo, ownerName: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">
                      Phone Number <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={companyInfo.phone}
                      onChange={(e) => setCompanyInfo({ ...companyInfo, phone: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">
                      Email <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={companyInfo.email}
                      onChange={(e) => setCompanyInfo({ ...companyInfo, email: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">GST Number</label>
                    <input
                      type="text"
                      value={companyInfo.gstNumber}
                      onChange={(e) => setCompanyInfo({ ...companyInfo, gstNumber: e.target.value.toUpperCase() })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-mono font-bold focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-700 mb-1.5">
                      Address <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={companyInfo.address}
                      onChange={(e) => setCompanyInfo({ ...companyInfo, address: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:outline-none focus:border-emerald-500 resize-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#008744] hover:bg-[#00743a] text-white text-xs font-bold shadow-md shadow-emerald-800/20 cursor-pointer"
                  >
                    <Save size={14} />
                    <span>Save Changes</span>
                  </button>
                </div>
              </form>

              {/* Backup & Export */}
              <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">Backup & Export</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Backup your data regularly and export for safe keeping.
                    </p>
                  </div>
                  <div className="px-4 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200/70 text-xs">
                    <div className="text-[10px] font-bold text-emerald-700 uppercase">Last Backup</div>
                    <div className="font-extrabold text-slate-900 mt-0.5">
                      {lastBackup.date} &bull; {lastBackup.time}
                    </div>
                    <div className="text-[10px] text-slate-500">By {lastBackup.by}</div>
                  </div>
                </div>

                {backupStatus && (
                  <div className="px-4 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-xs font-bold text-blue-800">
                    {backupStatus}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Backup Database */}
                  <button
                    type="button"
                    onClick={handleBackupDatabase}
                    className="p-4 rounded-2xl border border-slate-200 hover:border-emerald-300 bg-slate-50/70 hover:bg-emerald-50/50 text-left transition-all cursor-pointer space-y-2"
                  >
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                      <Database size={18} />
                    </div>
                    <div className="text-xs font-extrabold text-slate-900">Backup Database</div>
                    <div className="text-[11px] text-slate-500">
                      Create a backup of your current database
                    </div>
                  </button>

                  {/* Export Data (Excel) */}
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="p-4 rounded-2xl border border-slate-200 hover:border-blue-300 bg-slate-50/70 hover:bg-blue-50/50 text-left transition-all cursor-pointer space-y-2"
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
                      <FileSpreadsheet size={18} />
                    </div>
                    <div className="text-xs font-extrabold text-slate-900">Export Data (Excel)</div>
                    <div className="text-[11px] text-slate-500">
                      Export all data to Excel file
                    </div>
                  </button>

                  {/* Restore Database */}
                  <label className="p-4 rounded-2xl border border-slate-200 hover:border-amber-300 bg-slate-50/70 hover:bg-amber-50/50 text-left transition-all cursor-pointer space-y-2 block">
                    <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                      <RefreshCw size={18} />
                    </div>
                    <div className="text-xs font-extrabold text-slate-900">Restore Database</div>
                    <div className="text-[11px] text-slate-500">
                      Restore from previous backup
                    </div>
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={handleRestoreDatabase}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: MY PROFILE (Profile Info + Change Password + Login Activity in same tab) */}
          {activeTab === 'profile' && (
            <div className="space-y-6">
              {/* Section 1: Edit Profile Information */}
              <form
                onSubmit={handleSaveProfile}
                className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-4">
                    <UserAvatar name={user?.name} photoUrl={user?.photoUrl} size="lg" />
                    <div>
                      <h2 className="text-lg font-extrabold text-slate-900">{user?.name}</h2>
                      <p className="text-xs text-slate-500">
                        {user?.role?.name || 'User'} {user?.username ? `• @${user.username}` : ''}
                      </p>
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer self-start sm:self-auto">
                    <Upload size={14} />
                    <span>Change Photo</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleUploadMyPhoto}
                      className="hidden"
                    />
                  </label>
                </div>

                {profileMsg.text && (
                  <div
                    className={`px-4 py-2.5 rounded-xl text-xs font-bold border ${
                      profileMsg.type === 'error'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {profileMsg.text}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={profileForm.name}
                      onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">Username</label>
                    <input
                      type="text"
                      placeholder="e.g. admin"
                      value={profileForm.username}
                      onChange={(e) => setProfileForm({ ...profileForm, username: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">Email Address *</label>
                    <div className="relative">
                      <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="email"
                        required
                        value={profileForm.email}
                        onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                        className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">Phone Number</label>
                    <div className="relative">
                      <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="+91 98765 43210"
                        value={profileForm.phone}
                        onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                        className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">Designation / Employee Type</label>
                    <div className="relative">
                      <Briefcase size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <select
                        value={profileForm.designation}
                        onChange={(e) => setProfileForm({ ...profileForm, designation: e.target.value })}
                        className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:outline-none focus:border-emerald-500"
                      >
                        <option value="">Select designation</option>
                        {designationOptions.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">Bio / Notes</label>
                    <input
                      type="text"
                      placeholder="Short role summary or notes"
                      value={profileForm.bio}
                      onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#008744] hover:bg-[#00743a] text-white text-xs font-bold shadow-md shadow-emerald-800/20 cursor-pointer disabled:opacity-50"
                  >
                    <Save size={14} />
                    <span>{profileSaving ? 'Saving…' : 'Save Profile Changes'}</span>
                  </button>
                </div>
              </form>

              {/* Section 2: Change Password */}
              <form
                onSubmit={handleChangeMyPassword}
                className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                      <KeyRound size={17} />
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">Change Password</h3>
                      <p className="text-[11px] text-slate-500">Update your login password anytime (minimum 6 characters).</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPwd((p) => !p)}
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    {showPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                    <span>{showPwd ? 'Hide' : 'Show'}</span>
                  </button>
                </div>

                {pwdMsg.text && (
                  <div
                    className={`px-4 py-2.5 rounded-xl text-xs font-bold border ${
                      pwdMsg.type === 'error'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {pwdMsg.text}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">Current Password *</label>
                    <input
                      type={showPwd ? 'text' : 'password'}
                      required
                      value={pwdForm.currentPassword}
                      onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">New Password *</label>
                    <input
                      type={showPwd ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={pwdForm.newPassword}
                      onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">Confirm Password *</label>
                    <input
                      type={showPwd ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={pwdForm.confirmPassword}
                      onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={pwdSaving}
                    className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {pwdSaving ? 'Updating…' : 'Update Password'}
                  </button>
                </div>
              </form>

              {/* Section 3: Login Activity & Audit Trail */}
              <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
                    <History size={17} />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">Login Activity</h3>
                    <p className="text-[11px] text-slate-500">Recent sign-in sessions and account activity.</p>
                  </div>
                </div>

                {loadingActivity ? (
                  <p className="text-xs text-slate-400">Loading login sessions…</p>
                ) : loginSessions.length === 0 ? (
                  <p className="text-xs text-slate-400">No recent sessions recorded.</p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl overflow-hidden">
                    {loginSessions.map((sess) => (
                      <div key={sess._id} className="px-4 py-3 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2.5">
                          <Clock size={14} className="text-slate-400" />
                          <div>
                            <div className="font-bold text-slate-800">
                              Signed in {new Date(sess.createdAt).toLocaleString('en-IN')}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              Expires {new Date(sess.expiresAt).toLocaleString('en-IN')}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            sess.isCurrent
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : sess.active
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : 'bg-slate-100 text-slate-500 border-slate-200'
                          }`}
                        >
                          {sess.isCurrent ? 'Current Session' : sess.active ? 'Active' : 'Ended'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2">
                  <ActivityList />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {dialog?.type === 'account' && (
        <AccountForm
          account={dialog.account}
          roles={roles}
          sites={sites}
          onClose={() => setDialog(null)}
          onSaved={async () => {
            await load();
            if (dialog.account?._id === user._id) await refresh(false);
          }}
        />
      )}
      {dialog?.type === 'role' && (
        <RoleForm role={dialog.role} metadata={metadata} onSaved={load} onClose={() => setDialog(null)} />
      )}
      {dialog?.type === 'reset' && (
        <ResetPassword
          account={dialog.account}
          onClose={() => setDialog(null)}
          onSaved={dialog.account._id === user._id ? refresh : load}
        />
      )}
    </div>
  );
}

function ResetPassword({ account, onClose, onSaved }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await accountsApi.resetPassword(account._id, new FormData(event.currentTarget).get('password'));
      await onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <form
        onSubmit={submit}
        aria-label="Reset password"
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl"
      >
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <KeyRound size={17} className="text-emerald-600" />
          <span>Reset password for {account.name}</span>
        </h2>
        <p className="text-xs text-slate-500">
          Enter a new password (minimum 6 characters). They can sign in immediately with this password.
        </p>
        <label className="block text-xs font-bold text-slate-700">
          New password
          <input
            autoFocus
            type="password"
            name="password"
            minLength={6}
            autoComplete="new-password"
            className="mt-1.5 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            required
          />
        </label>
        {error && (
          <p role="alert" className="text-xs font-bold text-rose-700">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </button>
          <button
            className="px-4 py-2 rounded-xl bg-[#008744] hover:bg-[#00743a] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            disabled={busy}
          >
            {busy ? 'Saving…' : 'Reset Password'}
          </button>
        </div>
      </form>
    </div>
  );
}
