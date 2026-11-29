import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  FileDown,
  FileText,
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
  KeyRound,
  Loader2,
} from 'lucide-react';
import { Order, PageRoute, Product, StoredUserAccount, UserAccount } from '../types';
import { AvatarImage } from './BrandLogo';
import { downloadDigitalEditionPdf, downloadOrderReceiptPdf } from '../utils/pdfReceipt';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialAuthTab?: 'login' | 'register';
  passwordRecoveryMode?: boolean;
  onCancelRecovery?: () => void;
  account: UserAccount;
  registeredUsers: StoredUserAccount[];
  orders: Order[];
  products?: Product[];
  wishlistCount: number;
  pushEnabled?: boolean;
  unreadPushCount?: number;
  onTogglePushEnabled?: (enabled: boolean) => void;
  onOpenNotifications?: () => void;
  onSaveAccount: (nextAccount: UserAccount, toastMessage?: string) => void;
  onLogin: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; info?: string }> | { ok: boolean; error?: string; info?: string };
  onRegister: (
    newUser: StoredUserAccount
  ) => Promise<{ ok: boolean; error?: string; info?: string }> | { ok: boolean; error?: string; info?: string };
  onResetPassword?: (
    email: string
  ) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string };
  onUpdatePassword?: (
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string };
  onGoogleSignIn?: () => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string };
  onSignOut: () => void;
  onOpenWishlist: () => void;
  onNavigate: (route: PageRoute) => void;
  onShowToast: (title: string, subtitle?: string, variant?: 'success' | 'info' | 'warning') => void;
}

const BLOCKED_EXAMPLE_DOMAINS = new Set([
  'ejemplo.pe',
  'ejemplo.com',
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'california.pe',
  'fake.com',
]);

function isValidRealEmail(raw: string): { valid: boolean; reason?: string } {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(trimmed)) {
    return {
      valid: false,
      reason: 'Ingresa un correo electrónico válido con dominio completo (ej. tu-nombre@gmail.com o @empresa.pe).',
    };
  }
  const domain = trimmed.split('@')[1] || '';
  if (BLOCKED_EXAMPLE_DOMAINS.has(domain)) {
    return {
      valid: false,
      reason: `El dominio "@${domain}" es de ejemplo. Usa tu correo real (Gmail, Outlook, Hotmail o corporativo).`,
    };
  }
  return { valid: true };
}

function isValidPhone9(raw: string): boolean {
  return /^\d{9}$/.test(raw.trim());
}

function isValidDni8(raw: string): boolean {
  return /^\d{8}$/.test(raw.trim());
}

function getPasswordChecks(pwd: string) {
  return {
    minLength: pwd.length >= 8,
    hasUpper: /[A-Z]/.test(pwd),
    hasNumber: /[0-9]/.test(pwd),
  };
}

function validateStrongPassword(pwd: string): string | null {
  const checks = getPasswordChecks(pwd);
  if (!checks.minLength) return 'La contraseña debe tener al menos 8 caracteres.';
  if (!checks.hasUpper) return 'La contraseña debe incluir al menos 1 letra mayúscula.';
  if (!checks.hasNumber) return 'La contraseña debe incluir al menos 1 número.';
  return null;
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
  passwordRecoveryMode = false,
  onCancelRecovery,
  account,
  registeredUsers,
  orders,
  products = [],
  wishlistCount,
  pushEnabled = true,
  unreadPushCount = 0,
  onTogglePushEnabled,
  onOpenNotifications,
  onSaveAccount,
  onLogin,
  onRegister,
  onResetPassword,
  onUpdatePassword,
  onGoogleSignIn,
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
  const [authInfo, setAuthInfo] = useState<string | null>(null);
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [failedLoginAttempts, setFailedLoginAttempts] = useState(0);
  const [loginCooldownUntil, setLoginCooldownUntil] = useState<number>(0);
  const [cooldownSecondsLeft, setCooldownSecondsLeft] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setAuthTab(initialAuthTab);
      setAuthError(null);
      setAuthInfo(null);
      setIsSubmittingAuth(false);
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
      if (!account.isSignedIn || passwordRecoveryMode) {
        setLoginEmail('');
        setLoginPassword('');
        setRegisterPassword('');
        setRegisterConfirmPassword('');
        setNewPassword('');
        setConfirmNewPassword('');
      }
    }
  }, [isOpen, initialAuthTab, account, registeredUsers, passwordRecoveryMode]);

  useEffect(() => {
    if (!loginCooldownUntil) {
      setCooldownSecondsLeft(0);
      return;
    }
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((loginCooldownUntil - Date.now()) / 1000));
      setCooldownSecondsLeft(remaining);
      if (remaining <= 0) {
        setLoginCooldownUntil(0);
        setFailedLoginAttempts(0);
      }
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [loginCooldownUntil]);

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
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone && !isValidPhone9(cleanPhone)) {
      onShowToast('Teléfono inválido', 'Debe tener exactamente 9 dígitos numéricos.', 'warning');
      return;
    }
    const cleanDni = documentNumber.replace(/\D/g, '');
    if (cleanDni && account.role !== 'admin' && !isValidDni8(cleanDni)) {
      onShowToast('DNI inválido', 'El DNI debe tener exactamente 8 dígitos numéricos.', 'warning');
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

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);
    if (cooldownSecondsLeft > 0) {
      setAuthError(
        `Demasiados intentos fallidos. Espera ${cooldownSecondsLeft}s o usa "¿Olvidaste tu contraseña?".`
      );
      return;
    }
    if (!loginEmail.trim() || !loginPassword) {
      setAuthError('Ingresa tu correo electrónico y contraseña para continuar.');
      return;
    }
    setIsSubmittingAuth(true);
    try {
      const res = await onLogin(loginEmail, loginPassword);
      if (!res.ok) {
        const nextAttempts = failedLoginAttempts + 1;
        setFailedLoginAttempts(nextAttempts);
        if (nextAttempts >= 5) {
          setLoginCooldownUntil(Date.now() + 30_000);
          setAuthError(
            'Alcanzaste 5 intentos fallidos seguidos. Por seguridad, espera 30 segundos o recupera tu contraseña.'
          );
        } else if (nextAttempts >= 3) {
          const left = 5 - nextAttempts;
          setAuthError(
            `${res.error || 'No se pudo iniciar sesión.'} (Te quedan ${left} ${
              left === 1 ? 'intento' : 'intentos'
            } antes de una pausa de 30s).`
          );
        } else {
          setAuthError(res.error || 'No se pudo iniciar sesión.');
        }
        return;
      }
      setFailedLoginAttempts(0);
      setLoginCooldownUntil(0);
      if (res.info) {
        setAuthInfo(res.info);
        return;
      }
      onClose();
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleForgotPassword = async () => {
    setAuthError(null);
    setAuthInfo(null);
    if (!loginEmail.trim()) {
      setAuthError('Escribe tu correo electrónico arriba para enviarte el enlace de recuperación.');
      return;
    }
    if (!onResetPassword) return;
    setIsSubmittingAuth(true);
    try {
      const res = await onResetPassword(loginEmail.trim());
      if (!res.ok) {
        setAuthError(res.error || 'No se pudo enviar el correo de recuperación.');
        return;
      }
      setAuthInfo(
        'Te enviamos un correo con el enlace para restablecer tu contraseña. Revisa tu bandeja de entrada.'
      );
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);
    if (fullName.trim().length < 3) {
      setAuthError('Ingresa tu nombre y apellido (mínimo 3 caracteres).');
      return;
    }
    const emailCheck = isValidRealEmail(email);
    if (!emailCheck.valid) {
      setAuthError(emailCheck.reason || 'Ingresa un correo electrónico válido.');
      return;
    }
    if (!isValidPhone9(phone)) {
      setAuthError('El número de teléfono debe tener exactamente 9 dígitos (ej. 987654321).');
      return;
    }
    if (!isValidDni8(documentNumber)) {
      setAuthError('El DNI debe tener exactamente 8 dígitos numéricos (ej. 72849102).');
      return;
    }
    const pwdErr = validateStrongPassword(registerPassword.trim());
    if (pwdErr) {
      setAuthError(pwdErr);
      return;
    }
    if (registerPassword !== registerConfirmPassword) {
      setAuthError('Las contraseñas no coinciden. Verifica ambos campos.');
      return;
    }
    const cleanUsername =
      username.trim().replace(/^@/, '') ||
      fullName.trim().toLowerCase().replace(/\s+/g, '').slice(0, 14);

    setIsSubmittingAuth(true);
    try {
      const res = await onRegister({
        fullName: fullName.trim(),
        username: cleanUsername,
        email: email.trim(),
        phone: phone.trim(),
        documentNumber: documentNumber.trim(),
        department: department || 'Lima Metropolitana',
        district: district.trim(),
        address: address.trim(),
        avatarUrl: avatarUrl.trim(),
        role: 'customer',
        roleLabel: 'Cliente Nuevo',
        password: registerPassword,
      });
      if (!res.ok) {
        setAuthError(res.error || 'No se pudo crear la cuenta.');
        return;
      }
      if (res.info) {
        setAuthInfo(res.info);
        return;
      }
      onClose();
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleUpdatePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);
    const pwdErr = validateStrongPassword(newPassword.trim());
    if (pwdErr) {
      setAuthError(pwdErr);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setAuthError('Las contraseñas no coinciden.');
      return;
    }
    if (!onUpdatePassword) return;
    setIsSubmittingAuth(true);
    try {
      const res = await onUpdatePassword(newPassword);
      if (!res.ok) {
        setAuthError(res.error || 'No se pudo actualizar la contraseña.');
        return;
      }
      setNewPassword('');
      setConfirmNewPassword('');
      setAuthInfo('Contraseña actualizada correctamente.');
      if (passwordRecoveryMode) {
        onCancelRecovery?.();
        onClose();
      }
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleGoogleClick = async () => {
    if (!onGoogleSignIn) return;
    setAuthError(null);
    setAuthInfo(null);
    setIsSubmittingAuth(true);
    try {
      const res = await onGoogleSignIn();
      if (!res.ok) {
        setAuthError(res.error || 'No se pudo iniciar sesión con Google.');
      }
    } finally {
      setIsSubmittingAuth(false);
    }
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
        {passwordRecoveryMode ? (
          <div className="px-6 py-3 bg-[#fbf9f5] dark:bg-[#191030] border-b border-[#efeeea] dark:border-[#2d214a] flex items-center gap-2 text-[13px] font-bold text-[#6844c7] dark:text-[#c4b0ff]">
            <KeyRound className="w-4 h-4" />
            <span>Restablecer Contraseña</span>
          </div>
        ) : account.isSignedIn ? (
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
          {passwordRecoveryMode ? (
            <form onSubmit={handleUpdatePasswordSubmit} className="space-y-4">
              {authError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-[12px] font-semibold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}
              {authInfo && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-[12px] font-semibold flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{authInfo}</span>
                </div>
              )}
              <p className="text-[13px] text-[#49454d] dark:text-[#cec0e4]">
                Ingresa tu nueva contraseña segura para completar la recuperación de tu cuenta.
              </p>
              <div className="space-y-1.5">
                <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef] block">
                  Nueva contraseña *
                </label>
                <div className="relative flex items-center">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Mín. 8 caracteres, 1 mayúscula y 1 número"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[14px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((v) => !v)}
                    aria-label="Mostrar nueva contraseña"
                    className="absolute right-3 text-[#7a757d] hover:text-[#0b041d] dark:hover:text-white cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {(() => {
                  const checks = getPasswordChecks(newPassword);
                  return (
                    <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-semibold">
                      <span className={checks.minLength ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#7a757d]'}>
                        {checks.minLength ? '✓' : '•'} 8+ caracteres
                      </span>
                      <span className={checks.hasUpper ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#7a757d]'}>
                        {checks.hasUpper ? '✓' : '•'} 1 mayúscula
                      </span>
                      <span className={checks.hasNumber ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#7a757d]'}>
                        {checks.hasNumber ? '✓' : '•'} 1 número
                      </span>
                    </div>
                  );
                })()}
              </div>
              <div className="space-y-1.5">
                <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef] block">
                  Confirmar nueva contraseña *
                </label>
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Repite tu nueva contraseña"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[14px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                />
              </div>
              <div className="flex items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={isSubmittingAuth}
                  className="flex-1 py-2.5 px-5 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white font-bold text-[14px] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isSubmittingAuth ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                  <span>Guardar Nueva Contraseña</span>
                </button>
                {onCancelRecovery && (
                  <button
                    type="button"
                    onClick={() => {
                      onCancelRecovery();
                      onClose();
                    }}
                    className="py-2.5 px-4 rounded-xl bg-[#eae8e4] dark:bg-[#241b36] text-[#1b1c1a] dark:text-white text-[13px] font-bold cursor-pointer"
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </form>
          ) : !account.isSignedIn ? (
            authTab === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                {authError && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-[12px] font-semibold flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{authError}</span>
                  </div>
                )}

                {authInfo && (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-[12px] font-semibold flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{authInfo}</span>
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

                <div className="flex items-center justify-end">
                  {onResetPassword && (
                    <button
                      type="button"
                      disabled={isSubmittingAuth}
                      onClick={handleForgotPassword}
                      className="text-[12px] font-bold text-[#6844c7] dark:text-[#c4b0ff] hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>¿Olvidaste tu contraseña?</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={isSubmittingAuth || cooldownSecondsLeft > 0}
                    className="flex-1 py-2.5 px-5 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white font-bold text-[14px] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {isSubmittingAuth ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <LogIn className="w-4 h-4" />
                    )}
                    <span>
                      {cooldownSecondsLeft > 0
                        ? `Espera ${cooldownSecondsLeft}s`
                        : isSubmittingAuth
                        ? 'Verificando...'
                        : 'Iniciar Sesión'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError(null);
                      setAuthInfo(null);
                      setAuthTab('register');
                    }}
                    className="py-2.5 px-4 rounded-xl bg-[#eae8e4] dark:bg-[#241b36] hover:bg-[#dedbd5] dark:hover:bg-[#31244a] text-[#1b1c1a] dark:text-[#f5f3ef] font-bold text-[13px] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Crear Cuenta</span>
                  </button>
                </div>

                {onGoogleSignIn && (
                  <div className="space-y-3 pt-1">
                    <div className="flex items-center gap-3">
                      <div className="border-t border-[#efeeea] dark:border-[#2d214a] flex-1" />
                      <span className="text-[11px] font-bold text-[#7a757d] uppercase whitespace-nowrap">
                        o continúa con
                      </span>
                      <div className="border-t border-[#efeeea] dark:border-[#2d214a] flex-1" />
                    </div>
                    <button
                      type="button"
                      disabled={isSubmittingAuth}
                      onClick={handleGoogleClick}
                      className="w-full py-2.5 px-4 rounded-xl bg-white dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] hover:bg-[#fbf9f5] dark:hover:bg-[#261a47] text-[#0b041d] dark:text-white text-[13px] font-bold flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                        <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"/>
                        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"/>
                        <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"/>
                        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"/>
                      </svg>
                      <span>Continuar con Google</span>
                    </button>
                  </div>
                )}
              </form>
            ) : (
              <form noValidate onSubmit={handleRegisterSubmit} className="space-y-4">
                {authError && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-[12px] font-semibold flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{authError}</span>
                  </div>
                )}

                {authInfo && (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-[12px] font-semibold flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{authInfo}</span>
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
                      placeholder="tu-nombre@gmail.com"
                      className="w-full px-3 py-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                      Teléfono / WhatsApp * (9 dígitos)
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={9}
                      required
                      value={phone}
                      onChange={(e) =>
                        setPhone(e.target.value.replace(/\D/g, '').slice(0, 9))
                      }
                      placeholder="987654321"
                      className="w-full px-3 py-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                      DNI * (8 dígitos)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={8}
                      required
                      value={documentNumber}
                      onChange={(e) =>
                        setDocumentNumber(e.target.value.replace(/\D/g, '').slice(0, 8))
                      }
                      placeholder="72849102"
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
                        placeholder="Mín. 8 caracteres, 1 mayús., 1 núm."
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
                    {(() => {
                      const checks = getPasswordChecks(registerPassword);
                      return (
                        <div className="flex flex-wrap gap-2 pt-1 text-[10px] font-semibold">
                          <span className={checks.minLength ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#7a757d]'}>
                            {checks.minLength ? '✓' : '•'} 8+ chars
                          </span>
                          <span className={checks.hasUpper ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#7a757d]'}>
                            {checks.hasUpper ? '✓' : '•'} 1 mayúscula
                          </span>
                          <span className={checks.hasNumber ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#7a757d]'}>
                            {checks.hasNumber ? '✓' : '•'} 1 número
                          </span>
                        </div>
                      );
                    })()}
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

                {(() => {
                  const hasName = fullName.trim().length >= 3;
                  const emailOk = isValidRealEmail(email).valid;
                  const phoneOk = isValidPhone9(phone);
                  const dniOk = isValidDni8(documentNumber);
                  const pwdOk = validateStrongPassword(registerPassword.trim()) === null;
                  const matchOk =
                    registerPassword.length > 0 &&
                    registerPassword === registerConfirmPassword;
                  return (
                    <div className="p-3 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#efeeea] dark:border-[#2d214a] space-y-1.5">
                      <span className="text-[11px] font-extrabold text-[#49454d] dark:text-[#cec0e4] block">
                        Requisitos para crear tu cuenta (intentos ilimitados):
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px] font-semibold">
                        <span className={hasName ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#7a757d]'}>
                          {hasName ? '✓' : '•'} Nombre (3+ chars)
                        </span>
                        <span className={emailOk ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#7a757d]'}>
                          {emailOk ? '✓' : '•'} Correo real válido
                        </span>
                        <span className={phoneOk ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#7a757d]'}>
                          {phoneOk ? '✓' : '•'} Teléfono (9 dígitos)
                        </span>
                        <span className={dniOk ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#7a757d]'}>
                          {dniOk ? '✓' : '•'} DNI (8 dígitos)
                        </span>
                        <span className={pwdOk ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#7a757d]'}>
                          {pwdOk ? '✓' : '•'} Clave (8+, Mayús, Núm)
                        </span>
                        <span className={matchOk ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#7a757d]'}>
                          {matchOk ? '✓' : '•'} Claves coinciden
                        </span>
                      </div>
                    </div>
                  );
                })()}

                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={isSubmittingAuth}
                    className="flex-1 py-3 px-5 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white font-bold text-[14px] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {isSubmittingAuth ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <UserPlus className="w-4 h-4" />
                    )}
                    <span>{isSubmittingAuth ? 'Creando cuenta...' : 'Crear mi Cuenta'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError(null);
                      setAuthInfo(null);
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
                      {order.trackingCode && (
                        <p className="text-[11px] font-mono font-bold text-[#6844c7] dark:text-[#c4b0ff]">
                          Rastreo ({order.courierName || 'Courier'}): {order.trackingCode}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 flex-wrap">
                      <span className="text-[15px] font-extrabold text-[#6844c7] dark:text-[#c4b0ff] tabular-nums mr-1">
                        S/. {order.total.toFixed(2)}
                      </span>
                      {(order.department === 'Entrega Digital (PDF)' ||
                        order.pickupStore?.includes('Digital PDF')) && (
                        <button
                          type="button"
                          onClick={() => {
                            void downloadDigitalEditionPdf(order, products);
                            onShowToast(
                              'Edición Digital descargada',
                              `Edicion-Digital-${order.id}.pdf guardado.`,
                              'success'
                            );
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[12px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Libro PDF</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          void downloadOrderReceiptPdf(order);
                          onShowToast(
                            'Comprobante descargado',
                            `PDF de orden #${order.id} guardado.`,
                            'success'
                          );
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#241b36] dark:bg-[#6844c7] hover:bg-[#3a2c57] dark:hover:bg-[#5028ad] text-white text-[12px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        <span>Comprobante</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {account.role === 'admin' && (
                <div className="p-4 rounded-xl bg-[#e8ddff]/60 dark:bg-[#2a1a52] border border-[#6844c7]/30 flex items-center justify-between gap-4">
                  <div>
                    <h4 className="text-[14px] font-extrabold text-[#310082] dark:text-white">
                      Panel de Administración CALIFORNIA
                    </h4>
                    <p className="text-[12px] text-[#49454d] dark:text-[#cec0e4]">
                      Acceso total a inventario, ingresos, estadísticas, clientes y soporte.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigate('admin');
                    }}
                    className="px-4 py-2 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white text-[12px] font-bold whitespace-nowrap cursor-pointer"
                  >
                    Ir al Panel Admin
                  </button>
                </div>
              )}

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

              {onUpdatePassword && (
                <form
                  onSubmit={handleUpdatePasswordSubmit}
                  className="p-4 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#efeeea] dark:border-[#2d214a] space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-[#6844c7] dark:text-[#c4b0ff]" />
                    <h4 className="text-[14px] font-bold text-[#0b041d] dark:text-white">
                      Seguridad · Cambiar Contraseña
                    </h4>
                  </div>
                  {authError && (
                    <p className="text-[12px] font-semibold text-red-600 dark:text-red-400">
                      {authError}
                    </p>
                  )}
                  {authInfo && (
                    <p className="text-[12px] font-semibold text-emerald-600 dark:text-emerald-400">
                      {authInfo}
                    </p>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Nueva clave (8+ chars, 1 mayús, 1 núm)"
                      className="px-3 py-2 rounded-xl bg-white dark:bg-[#140b29] border border-[#e4e2de] dark:border-[#342657] text-[12px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                    />
                    <input
                      type="password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Confirmar nueva clave"
                      className="px-3 py-2 rounded-xl bg-white dark:bg-[#140b29] border border-[#e4e2de] dark:border-[#342657] text-[12px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSubmittingAuth}
                    className="px-4 py-2 rounded-xl bg-[#0b041d] dark:bg-[#6844c7] hover:bg-[#6844c7] dark:hover:bg-[#5028ad] text-white text-[12px] font-bold cursor-pointer disabled:opacity-60"
                  >
                    {isSubmittingAuth ? 'Actualizando...' : 'Actualizar Contraseña'}
                  </button>
                </form>
              )}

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
