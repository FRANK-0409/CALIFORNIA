import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  FileDown,
  Heart,
  LogIn,
  LogOut,
  MapPin,
  Package,
  ShoppingBag,
  Trash2,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { Order, PageRoute, StoredUserAccount, UserAccount } from '../types';
import { AvatarImage } from './BrandLogo';
import { downloadOrderReceiptPdf } from '../utils/pdfReceipt';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialAuthTab?: 'login' | 'register';
  account: UserAccount;
  registeredUsers: StoredUserAccount[];
  orders: Order[];
  wishlistCount: number;
  pushEnabled?: boolean;
  unreadPushCount?: number;
  onTogglePushEnabled?: (enabled: boolean) => void;
  onOpenNotifications?: () => void;
  onSaveAccount: (nextAccount: UserAccount, toastMessage?: string) => void;
  onLogin: (email: string, password: string) => { ok: boolean; error?: string };
  onRegister: (newUser: StoredUserAccount) => { ok: boolean; error?: string };
  onSignOut: () => void;
  onOpenWishlist: () => void;
  onNavigate: (route: PageRoute) => void;
  onShowToast: (title: string, subtitle?: string, variant?: 'success' | 'info' | 'warning') => void;
}

const DEPARTMENTS = [
  'Lima Metropolitana',
  'Callao',
  'Arequipa',
  'Cusco',
  'La Libertad (Trujillo)',
];

const STATUS_LABELS: Record<Order['status'], string> = {
  pendiente: 'Pendiente',
  preparacion: 'Preparado',
  enviado: 'Enviado',
  completado: 'Entregado',
};

const STATUS_CLASSES: Record<Order['status'], string> = {
  pendiente: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
  preparacion: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300',
  enviado: 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300',
  completado: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
};

function makeInitialsSvgDataUrl(initials: string, bgHex: string): string {
  const safe = (initials || 'US').slice(0, 2).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="60" fill="${bgHex}"/><text x="60" y="72" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="44" font-weight="800" fill="#ffffff">${safe}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function resizeImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen no compatible'));
      img.onload = () => {
        const size = 240;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  onClose,
  initialAuthTab = 'login',
  account,
  registeredUsers,
  orders,
  wishlistCount,
  pushEnabled = true,
  unreadPushCount = 0,
  onTogglePushEnabled,
  onOpenNotifications,
  onSaveAccount,
  onLogin,
  onRegister,
  onSignOut,
  onOpenWishlist,
  onNavigate,
  onShowToast,
}) => {
  const [activeTab, setActiveTab] = useState<'perfil' | 'pedidos' | 'preferencias'>('perfil');
  const [authTab, setAuthTab] = useState<'login' | 'register'>(initialAuthTab);

  // Profile / Register editable state
  const [fullName, setFullName] = useState(account.fullName);
  const [username, setUsername] = useState(account.username);
  const [email, setEmail] = useState(account.email);
  const [phone, setPhone] = useState(account.phone);
  const [documentNumber, setDocumentNumber] = useState(account.documentNumber);
  const [department, setDepartment] = useState(account.department);
  const [district, setDistrict] = useState(account.district);
  const [address, setAddress] = useState(account.address);
  const [avatarUrl, setAvatarUrl] = useState(account.avatarUrl);
  const [roleLabel, setRoleLabel] = useState(account.roleLabel);

  // Auth form fields when signed out
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [registerPassword, setRegisterPassword] = useState('');
  const [registerConfirmPassword, setRegisterConfirmPassword] = useState('');
  const [showRegPass, setShowRegPass] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setAuthTab(initialAuthTab);
      setAuthError(null);
      setFullName(account.fullName);
      setUsername(account.username);
      setEmail(account.email);
      setPhone(account.phone);
      setDocumentNumber(account.documentNumber);
      setDepartment(account.department || 'Lima Metropolitana');
      setDistrict(account.district);
      setAddress(account.address);
      setAvatarUrl(account.avatarUrl);
      setRoleLabel(account.roleLabel || 'Cliente Nuevo');
      if (!account.isSignedIn) {
        setLoginEmail('');
        setLoginPassword('');
        setRegisterPassword('');
        setRegisterConfirmPassword('');
      }
    }
  }, [isOpen, initialAuthTab, account, registeredUsers]);

  if (!isOpen) return null;

  const computedInitials = (() => {
    const parts = (fullName || 'US').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return (parts[0] || 'US').slice(0, 2).toUpperCase();
  })();

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onShowToast('Archivo inválido', 'Selecciona una foto PNG, JPG o WEBP.', 'warning');
      return;
    }
    try {
      const dataUrl = await resizeImageFileToDataUrl(file);
      setAvatarUrl(dataUrl);
      onShowToast('Foto cargada', 'Haz clic en guardar para aplicarla en tu cuenta.', 'info');
    } catch {
      onShowToast('No se pudo cargar la foto', 'Prueba con otra imagen JPG o PNG.', 'warning');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      onShowToast('Ingresa tu nombre completo', undefined, 'warning');
      return;
    }
    const cleanUsername =
      username.trim().replace(/^@/, '') ||
      fullName.trim().toLowerCase().replace(/\s+/g, '').slice(0, 14);

    onSaveAccount(
      {
        ...account,
        isSignedIn: true,
        fullName: fullName.trim(),
        username: cleanUsername,
        email: email.trim() || account.email,
        phone: phone.trim() || account.phone,
        documentNumber: documentNumber.trim() || account.documentNumber,
        department,
        district: district.trim(),
        address: address.trim(),
        avatarUrl: avatarUrl.trim(),
        roleLabel: roleLabel || 'Cliente Nuevo',
      },
      'Perfil actualizado correctamente'
    );
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!loginEmail.trim() || !loginPassword) {
      setAuthError('Ingresa tu correo y contraseña para continuar.');
      return;
    }
    const res = onLogin(loginEmail, loginPassword);
    if (!res.ok) {
      setAuthError(res.error || 'No se pudo iniciar sesión.');
      return;
    }
    onClose();
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!fullName.trim() || !email.trim()) {
      setAuthError('Completa tu nombre completo y correo electrónico.');
      return;
    }
    if (registerPassword.trim().length < 4) {
      setAuthError('La contraseña debe tener al menos 4 caracteres.');
      return;
    }
    if (registerPassword !== registerConfirmPassword) {
      setAuthError('Las contraseñas no coinciden.');
      return;
    }
    const cleanUsername =
      username.trim().replace(/^@/, '') ||
      fullName.trim().toLowerCase().replace(/\s+/g, '').slice(0, 14);

    const res = onRegister({
      fullName: fullName.trim(),
      username: cleanUsername,
      email: email.trim(),
      phone: phone.trim(),
      documentNumber: documentNumber.trim(),
      department: department || 'Lima Metropolitana',
      district: district.trim(),
      address: address.trim(),
      avatarUrl: avatarUrl.trim(),
      roleLabel: 'Cliente Nuevo',
      password: registerPassword,
    });
    if (!res.ok) {
      setAuthError(res.error || 'No se pudo crear la cuenta.');
      return;
    }
    onClose();
  };

  const avatarPresets = [
    { label: 'Violeta', url: makeInitialsSvgDataUrl(computedInitials, '#6844c7') },
    { label: 'Borgoña', url: makeInitialsSvgDataUrl(computedInitials, '#6e1d36') },
    { label: 'Obsidiana', url: makeInitialsSvgDataUrl(computedInitials, '#241b36') },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-[#0b041d]/60 backdrop-blur-xs"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-2xl bg-white dark:bg-[#140b29] border border-[#efeeea] dark:border-[#2d214a] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Top Header */}
        <div className="px-6 py-5 bg-[#241b36] dark:bg-[#0e0720] text-white flex items-center justify-between gap-4 border-b border-white/10">
          {account.isSignedIn ? (
            <div className="flex items-center gap-4 min-w-0">
              <AvatarImage
                src={avatarUrl || account.avatarUrl}
                name={fullName || account.fullName}
                className="w-14 h-14 rounded-full ring-2 ring-[#6844c7] ring-offset-2 ring-offset-[#241b36]"
                textClassName="text-[18px]"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-[18px] font-extrabold truncate">
                    {account.fullName}
                  </h2>
                  <span className="text-[10px] font-bold bg-[#6844c7] text-white px-2 py-0.5 rounded-full whitespace-nowrap">
                    {account.roleLabel}
                  </span>
                </div>
                <p className="text-[12px] text-[#cec0e4] truncate">
                  @{account.username} · {account.email}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#6844c7] flex items-center justify-center">
                <User className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-[18px] font-extrabold">Tu Cuenta CALIFORNIA</h2>
                <p className="text-[12px] text-[#cec0e4]">
                  Inicia sesión o crea tu perfil de lector con foto y envíos guardados
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de cuenta"
            className="p-2 rounded-lg text-[#cec0e4] hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        {account.isSignedIn ? (
          <div className="px-6 pt-3 pb-0 bg-[#fbf9f5] dark:bg-[#191030] border-b border-[#efeeea] dark:border-[#2d214a] flex items-center gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('perfil')}
              className={`px-4 py-2.5 text-[13px] font-bold border-b-2 transition-colors whitespace-nowrap flex items-center gap-2 cursor-pointer ${
                activeTab === 'perfil'
                  ? 'border-[#6844c7] text-[#6844c7] dark:text-[#c4b0ff]'
                  : 'border-transparent text-[#49454d] dark:text-[#cec0e4] hover:text-[#0b041d] dark:hover:text-white'
              }`}
            >
              <User className="w-4 h-4" />
              <span>Mi Perfil &amp; Foto</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('pedidos')}
              className={`px-4 py-2.5 text-[13px] font-bold border-b-2 transition-colors whitespace-nowrap flex items-center gap-2 cursor-pointer ${
                activeTab === 'pedidos'
                  ? 'border-[#6844c7] text-[#6844c7] dark:text-[#c4b0ff]'
                  : 'border-transparent text-[#49454d] dark:text-[#cec0e4] hover:text-[#0b041d] dark:hover:text-white'
              }`}
            >
              <Package className="w-4 h-4" />
              <span>Mis Pedidos ({orders.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('preferencias')}
              className={`px-4 py-2.5 text-[13px] font-bold border-b-2 transition-colors whitespace-nowrap flex items-center gap-2 cursor-pointer ${
                activeTab === 'preferencias'
                  ? 'border-[#6844c7] text-[#6844c7] dark:text-[#c4b0ff]'
                  : 'border-transparent text-[#49454d] dark:text-[#cec0e4] hover:text-[#0b041d] dark:hover:text-white'
              }`}
            >
              <Heart className="w-4 h-4" />
              <span>Favoritos &amp; Sesión</span>
            </button>
          </div>
        ) : (
          <div className="px-6 pt-3 pb-0 bg-[#fbf9f5] dark:bg-[#191030] border-b border-[#efeeea] dark:border-[#2d214a] flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAuthTab('login')}
              className={`px-4 py-2.5 text-[13px] font-bold border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
                authTab === 'login'
                  ? 'border-[#6844c7] text-[#6844c7] dark:text-[#c4b0ff]'
                  : 'border-transparent text-[#49454d] dark:text-[#cec0e4]'
              }`}
            >
              <LogIn className="w-4 h-4" />
              <span>Iniciar Sesión</span>
            </button>
            <button
              type="button"
              onClick={() => setAuthTab('register')}
              className={`px-4 py-2.5 text-[13px] font-bold border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
                authTab === 'register'
                  ? 'border-[#6844c7] text-[#6844c7] dark:text-[#c4b0ff]'
                  : 'border-transparent text-[#49454d] dark:text-[#cec0e4]'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>Crear Cuenta</span>
            </button>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {!account.isSignedIn ? (
            authTab === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                {authError && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-[12px] font-semibold flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{authError}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef] block">
                    Correo electrónico
                  </label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => {
                      setLoginEmail(e.target.value);
                      setAuthError(null);
                    }}
                    placeholder="tu-correo@ejemplo.pe"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[14px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef] block">
                    Contraseña
                  </label>
                  <div className="relative flex items-center">
                    <input
                      type={showLoginPass ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => {
                        setLoginPassword(e.target.value);
                        setAuthError(null);
                      }}
                      placeholder="Ingresa tu contraseña"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[14px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass((v) => !v)}
                      aria-label="Mostrar contraseña"
                      className="absolute right-3 text-[#7a757d] hover:text-[#0b041d] dark:hover:text-white cursor-pointer"
                    >
                      {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                  <button
                    type="submit"
                    className="flex-1 py-2.5 px-5 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white font-bold text-[14px] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Iniciar Sesión</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError(null);
                      setAuthTab('register');
                    }}
                    className="py-2.5 px-4 rounded-xl bg-[#eae8e4] dark:bg-[#241b36] hover:bg-[#dedbd5] dark:hover:bg-[#31244a] text-[#1b1c1a] dark:text-[#f5f3ef] font-bold text-[13px] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Crear Cuenta</span>
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                {authError && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-[12px] font-semibold flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{authError}</span>
                  </div>
                )}

                {/* Avatar selection for new account */}
                <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#efeeea] dark:border-[#2d214a]">
                  <AvatarImage
                    src={avatarUrl}
                    name={fullName || 'Nuevo Usuario'}
                    className="w-16 h-16 rounded-full"
                    textClassName="text-[18px]"
                  />
                  <div className="flex-1 space-y-2 text-center sm:text-left">
                    <p className="text-[13px] font-bold text-[#0b041d] dark:text-white">
                      Elige tu foto de perfil
                    </p>
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-lg bg-[#6844c7] text-white text-[12px] font-bold hover:bg-[#5028ad] flex items-center gap-1.5 cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>Subir foto</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAvatarUrl('')}
                        className="px-3 py-1.5 rounded-lg bg-[#eae8e4] dark:bg-[#241b36] text-[#1b1c1a] dark:text-[#f5f3ef] text-[12px] font-semibold cursor-pointer"
                      >
                        Usar iniciales
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                      Nombre completo *
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ej. Valeria Quispe Torres"
                      className="w-full px-3 py-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                      Correo electrónico *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="valeria@ejemplo.pe"
                      className="w-full px-3 py-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                      Teléfono / WhatsApp
                    </label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="987 654 321"
                      className="w-full px-3 py-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                      DNI (para Boleta rápida)
                    </label>
                    <input
                      type="text"
                      value={documentNumber}
                      onChange={(e) => setDocumentNumber(e.target.value)}
                      placeholder="Ej. 72849102"
                      className="w-full px-3 py-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                      Contraseña *
                    </label>
                    <div className="relative flex items-center">
                      <input
                        type={showRegPass ? 'text' : 'password'}
                        required
                        value={registerPassword}
                        onChange={(e) => setRegisterPassword(e.target.value)}
                        placeholder="Mínimo 4 caracteres"
                        className="w-full px-3 py-2 pr-9 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPass((v) => !v)}
                        className="absolute right-2.5 text-[#7a757d] hover:text-[#0b041d] dark:hover:text-white cursor-pointer"
                      >
                        {showRegPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                      Confirmar contraseña *
                    </label>
                    <input
                      type={showRegPass ? 'text' : 'password'}
                      required
                      value={registerConfirmPassword}
                      onChange={(e) => setRegisterConfirmPassword(e.target.value)}
                      placeholder="Repite tu contraseña"
                      className="w-full px-3 py-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                      Distrito de envío
                    </label>
                    <input
                      type="text"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      placeholder="Miraflores / San Borja"
                      className="w-full px-3 py-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                      Dirección exacta
                    </label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Av. Larco 840"
                      className="w-full px-3 py-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                  <button
                    type="submit"
                    className="flex-1 py-3 px-5 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white font-bold text-[14px] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Crear mi Cuenta</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError(null);
                      setAuthTab('login');
                    }}
                    className="py-3 px-4 rounded-xl bg-[#eae8e4] dark:bg-[#241b36] hover:bg-[#dedbd5] dark:hover:bg-[#31244a] text-[#1b1c1a] dark:text-[#f5f3ef] font-bold text-[13px] transition-colors cursor-pointer"
                  >
                    Ya tengo cuenta
                  </button>
                </div>
              </form>
            )
          ) : activeTab === 'perfil' ? (
            <form onSubmit={handleSaveProfile} className="space-y-6">
              {/* Photo Editor Block */}
              <div className="p-4 rounded-2xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#efeeea] dark:border-[#2d214a] space-y-4">
                <div className="flex flex-col sm:flex-row items-center gap-4">
                  <AvatarImage
                    src={avatarUrl}
                    name={fullName}
                    className="w-20 h-20 rounded-full ring-2 ring-[#6844c7]/40"
                    textClassName="text-[22px]"
                  />
                  <div className="flex-1 space-y-2 text-center sm:text-left w-full">
                    <div>
                      <h3 className="text-[14px] font-bold text-[#0b041d] dark:text-white">
                        Foto de perfil
                      </h3>
                      <p className="text-[12px] text-[#49454d] dark:text-[#cec0e4]">
                        Sube una foto desde tu computadora o celular, pega un enlace o usa tus iniciales.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3.5 py-2 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white text-[12px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>Subir foto</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAvatarUrl('')}
                        className="px-3 py-2 rounded-xl bg-white dark:bg-[#140b29] border border-[#e4e2de] dark:border-[#342657] text-[#49454d] dark:text-[#cec0e4] hover:text-[#ba1a1a] text-[12px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Usar iniciales ({computedInitials})</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Preset Avatars + URL Input */}
                <div className="pt-3 border-t border-[#efeeea] dark:border-[#2d214a] grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] shrink-0">
                      Rápidos:
                    </span>
                    <div className="flex items-center gap-2">
                      {avatarPresets.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setAvatarUrl(preset.url)}
                          title={preset.label}
                          className={`w-8 h-8 rounded-full overflow-hidden border-2 transition-transform hover:scale-105 cursor-pointer ${
                            avatarUrl === preset.url
                              ? 'border-[#6844c7] scale-105'
                              : 'border-transparent'
                          }`}
                        >
                          <img
                            src={preset.url}
                            alt={preset.label}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    type="url"
                    value={avatarUrl.startsWith('data:') ? '' : avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    placeholder="O pega una URL de imagen (https://...)"
                    className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-[#140b29] border border-[#e4e2de] dark:border-[#342657] text-[12px] text-[#0b041d] dark:text-white placeholder:text-[#7a757d] focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                  />
                </div>
              </div>

              {/* Personal Info Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                    Nombre completo
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                    Nombre de usuario (@alias)
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="tu_usuario"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                    Correo electrónico
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                    DNI (para Boleta SUNAT)
                  </label>
                  <input
                    type="text"
                    value={documentNumber}
                    onChange={(e) => setDocumentNumber(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                    Nivel / Etiqueta de Lector
                  </label>
                  <select
                    value={roleLabel}
                    onChange={(e) => setRoleLabel(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                  >
                    <option value="Lectura VIP">Lectura VIP</option>
                    <option value="Coleccionista Manga">Coleccionista Manga</option>
                    <option value="Lector Universitario">Lector Universitario</option>
                    <option value="Cliente Frecuente">Cliente Frecuente</option>
                  </select>
                </div>
              </div>

              {/* Saved Address */}
              <div className="space-y-3 pt-2 border-t border-[#efeeea] dark:border-[#2d214a]">
                <div className="flex items-center gap-2 text-[13px] font-bold text-[#0b041d] dark:text-white">
                  <MapPin className="w-4 h-4 text-[#6844c7] dark:text-[#c4b0ff]" />
                  <span>Dirección predeterminada de envío</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#49454d] dark:text-[#cec0e4]">
                      Departamento / Región
                    </label>
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                    >
                      {DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#49454d] dark:text-[#cec0e4]">
                      Distrito
                    </label>
                    <input
                      type="text"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-[11px] font-semibold text-[#49454d] dark:text-[#cec0e4]">
                      Dirección exacta
                    </label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-[#7a757d] dark:text-[#a89bc2]">
                  Estos datos se completan automáticamente cuando vayas a finalizar tu compra.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onSignOut();
                    onClose();
                  }}
                  className="px-4 py-2.5 rounded-xl border border-[#ba1a1a]/30 text-[#ba1a1a] dark:text-[#ff8a9b] hover:bg-[#ba1a1a]/10 text-[13px] font-bold flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Cerrar Sesión</span>
                </button>

                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white text-[14px] font-bold flex items-center gap-2 transition-colors cursor-pointer shadow-sm"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Guardar Cambios</span>
                </button>
              </div>
            </form>
          ) : activeTab === 'pedidos' ? (
            <div className="space-y-3">
              {orders.length === 0 ? (
                <div className="text-center py-12 space-y-3">
                  <ShoppingBag className="w-10 h-10 mx-auto text-[#cac4cd] dark:text-[#493b69]" />
                  <p className="text-[14px] font-semibold text-[#49454d] dark:text-[#cec0e4]">
                    Aún no has realizado pedidos en la tienda.
                  </p>
                </div>
              ) : (
                orders.map((order) => (
                  <div
                    key={order.id}
                    className="p-4 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#efeeea] dark:border-[#2d214a] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[13px] font-extrabold text-[#0b041d] dark:text-white">
                          #{order.id}
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${STATUS_CLASSES[order.status]}`}
                        >
                          {STATUS_LABELS[order.status]}
                        </span>
                        <span className="text-[11px] text-[#7a757d] dark:text-[#a89bc2]">
                          {order.dateLabel}
                        </span>
                      </div>
                      <p className="text-[13px] font-semibold text-[#1b1c1a] dark:text-[#f5f3ef] truncate">
                        {order.itemsSummary}
                      </p>
                      <p className="text-[11px] text-[#49454d] dark:text-[#cec0e4]">
                        {order.paymentMethod} ·{' '}
                        {order.deliveryMode === 'retiro'
                          ? order.pickupStore || 'Retiro en tienda'
                          : `${order.district}, ${order.department}`}
                      </p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span className="text-[15px] font-extrabold text-[#6844c7] dark:text-[#c4b0ff] tabular-nums">
                        S/. {order.total.toFixed(2)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          downloadOrderReceiptPdf(order);
                          onShowToast(
                            'Comprobante descargado',
                            `PDF de orden #${order.id} guardado.`,
                            'success'
                          );
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#241b36] dark:bg-[#6844c7] hover:bg-[#3a2c57] dark:hover:bg-[#5028ad] text-white text-[12px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        <span>PDF</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {onOpenNotifications && (
                <div className="p-4 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#efeeea] dark:border-[#2d214a] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-[#6844c7] dark:text-[#c4b0ff]" />
                      <h4 className="text-[14px] font-bold text-[#0b041d] dark:text-white">
                        Notificaciones Push de Pedidos
                      </h4>
                      {unreadPushCount > 0 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#e1596f] text-white tabular-nums">
                          {unreadPushCount} nuevas
                        </span>
                      )}
                    </div>
                    <p className="text-[12px] text-[#49454d] dark:text-[#cec0e4]">
                      Avisos automáticos cuando tu orden pasa a Preparado, Enviado o Entregado ({pushEnabled ? 'Activas' : 'Pausadas'}).
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {onTogglePushEnabled && (
                      <button
                        type="button"
                        onClick={() => onTogglePushEnabled(!pushEnabled)}
                        className="px-3 py-2 rounded-xl bg-[#eae8e4] dark:bg-[#241b36] hover:bg-[#dedbd5] dark:hover:bg-[#31244a] text-[#1b1c1a] dark:text-white text-[12px] font-bold cursor-pointer"
                      >
                        {pushEnabled ? 'Pausar' : 'Activar'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onOpenNotifications}
                      className="px-4 py-2 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white text-[12px] font-bold whitespace-nowrap cursor-pointer"
                    >
                      Ver Alertas
                    </button>
                  </div>
                </div>
              )}

              <div className="p-4 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#efeeea] dark:border-[#2d214a] flex items-center justify-between gap-4">
                <div>
                  <h4 className="text-[14px] font-bold text-[#0b041d] dark:text-white">
                    Tu Lista de Deseos ({wishlistCount})
                  </h4>
                  <p className="text-[12px] text-[#49454d] dark:text-[#cec0e4]">
                    Revisa tus mangas, novelas ligeras y libros guardados para tu próxima compra.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenWishlist();
                  }}
                  className="px-4 py-2 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white text-[12px] font-bold whitespace-nowrap cursor-pointer"
                >
                  Ver Favoritos
                </button>
              </div>

              <div className="p-4 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#efeeea] dark:border-[#2d214a] flex items-center justify-between gap-4">
                <div>
                  <h4 className="text-[14px] font-bold text-[#0b041d] dark:text-white">
                    Ir al Checkout Rápido
                  </h4>
                  <p className="text-[12px] text-[#49454d] dark:text-[#cec0e4]">
                    Tu nombre, DNI y dirección guardados se aplican automáticamente.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate('detalle');
                  }}
                  className="px-4 py-2 rounded-xl bg-[#eae8e4] dark:bg-[#241b36] hover:bg-[#dedbd5] dark:hover:bg-[#31244a] text-[#1b1c1a] dark:text-white text-[12px] font-bold whitespace-nowrap cursor-pointer"
                >
                  Ir a Pagar
                </button>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    onSignOut();
                    onClose();
                  }}
                  className="px-4 py-2.5 rounded-xl border border-[#ba1a1a]/30 text-[#ba1a1a] dark:text-[#ff8a9b] hover:bg-[#ba1a1a]/10 text-[13px] font-bold flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Cerrar Sesión</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Hidden file input for profile photo upload */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleUploadPhoto}
          className="hidden"
        />
      </div>
    </div>
  );
};
