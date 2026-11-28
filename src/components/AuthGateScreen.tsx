import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  BookOpen,
  Camera,
  Eye,
  EyeOff,
  LogIn,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  UserPlus,
} from 'lucide-react';
import { StoredUserAccount } from '../types';
import { AvatarImage, BrandLogo } from './BrandLogo';

interface AuthGateScreenProps {
  onLogin: (email: string, password: string) => { ok: boolean; error?: string };
  onRegister: (newUser: StoredUserAccount) => { ok: boolean; error?: string };
  onContinueAsGuest: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  totalProductsCount: number;
  onShowToast: (
    title: string,
    subtitle?: string,
    variant?: 'success' | 'info' | 'warning'
  ) => void;
}

function resizeImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato no compatible'));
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

export const AuthGateScreen: React.FC<AuthGateScreenProps> = ({
  onLogin,
  onRegister,
  onContinueAsGuest,
  theme,
  onToggleTheme,
  totalProductsCount,
  onShowToast,
}) => {
  const [tab, setTab] = useState<'register' | 'login'>('register');
  const [authError, setAuthError] = useState<string | null>(null);

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);

  // Register fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [district, setDistrict] = useState('');
  const [address, setAddress] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showRegPass, setShowRegPass] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onShowToast('Archivo inválido', 'Selecciona una imagen JPG, PNG o WEBP.', 'warning');
      return;
    }
    try {
      const dataUrl = await resizeImageFileToDataUrl(file);
      setAvatarUrl(dataUrl);
      onShowToast('Foto de perfil lista', undefined, 'info');
    } catch {
      onShowToast('No se pudo procesar la foto', undefined, 'warning');
    } finally {
      e.target.value = '';
    }
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const res = onLogin(loginEmail, loginPassword);
    if (!res.ok) {
      setAuthError(res.error || 'Credenciales incorrectas.');
    }
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!fullName.trim() || !email.trim()) {
      setAuthError('Completa tu nombre completo y correo electrónico.');
      return;
    }
    if (password.trim().length < 4) {
      setAuthError('La contraseña debe tener al menos 4 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setAuthError('Las contraseñas no coinciden.');
      return;
    }
    const cleanUsername =
      fullName.trim().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'lector';
    const res = onRegister({
      fullName: fullName.trim(),
      username: cleanUsername,
      email: email.trim(),
      phone: phone.trim(),
      documentNumber: '',
      department: 'Lima Metropolitana',
      district: district.trim(),
      address: address.trim(),
      avatarUrl: avatarUrl.trim(),
      roleLabel: 'Cliente Nuevo',
      password,
    });
    if (!res.ok) {
      setAuthError(res.error || 'No se pudo registrar la cuenta.');
    }
  };

  return (
    <div className="min-h-screen bg-[#fbf9f5] dark:bg-[#0b041d] text-[#1b1c1a] dark:text-[#f5f3ef] flex flex-col transition-colors">
      {/* Top Bar */}
      <header className="w-full px-6 lg:px-12 py-4 flex items-center justify-between border-b border-[#efeeea] dark:border-[#241b36] bg-white/80 dark:bg-[#120926]/80 backdrop-blur-md">
        <BrandLogo variant="constellation" className="h-11 w-auto" />
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 rounded-xl bg-[#eae8e4] dark:bg-[#241b36] text-[#1b1c1a] dark:text-[#ffdadc] hover:bg-[#dedbd5] dark:hover:bg-[#31244a] transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-300" />
            ) : (
              <Moon className="w-4 h-4 text-[#6844c7]" />
            )}
            <span className="hidden sm:inline text-[12px] font-bold">
              {theme === 'dark' ? 'Modo Claro' : 'Modo Oscuro'}
            </span>
          </button>
          <button
            type="button"
            onClick={onContinueAsGuest}
            className="px-4 py-2 rounded-xl bg-[#efeeea] dark:bg-[#241b36] hover:bg-[#e4e2de] dark:hover:bg-[#31244a] text-[#0b041d] dark:text-white text-[12px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>Explorar tienda</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Main Split Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Left Editorial Pitch */}
        <section className="lg:col-span-5 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e8ddff] dark:bg-[#241b36] text-[#310082] dark:text-[#c4b0ff] text-[11px] font-extrabold tracking-wide">
            <Sparkles className="w-3.5 h-3.5" />
            <span>ACCESO DE LECTORES · CALIFORNIA PERÚ</span>
          </div>

          <h1 className="text-[32px] sm:text-[40px] font-extrabold text-[#0b041d] dark:text-white leading-[1.12] tracking-tight">
            Crea tu cuenta y entra a nuestra librería
          </h1>

          <p className="text-[15px] text-[#49454d] dark:text-[#cec0e4] leading-relaxed">
            Regístrate o inicia sesión para personalizar tu perfil con foto, guardar direcciones de envío en Perú y activar alertas Push automáticas cuando tus pedidos pasen a{' '}
            <strong className="text-[#0b041d] dark:text-white">Preparado</strong>,{' '}
            <strong className="text-[#0b041d] dark:text-white">Enviado</strong> y{' '}
            <strong className="text-[#0b041d] dark:text-white">Entregado</strong>.
          </p>

          <div className="space-y-3 pt-2">
            {[
              {
                Icon: BookOpen,
                title: `${totalProductsCount}+ obras reales en catálogo`,
                desc: 'Mangas, novelas ligeras, libros, cómics y accesorios con stock y ofertas en Soles (S/).',
              },
              {
                Icon: Bell,
                title: 'Notificaciones Push en tiempo real',
                desc: 'Aviso directo a tu cuenta y navegador con cada actualización de tu orden.',
              },
              {
                Icon: ShieldCheck,
                title: 'Checkout B2C con Yape QR y Boleta/Factura PDF',
                desc: 'Tus datos registrados completan automáticamente el formulario de compra.',
              },
            ].map((item) => {
              const Icon = item.Icon;
              return (
                <div
                  key={item.title}
                  className="p-3.5 rounded-2xl bg-white dark:bg-[#170e2e] border border-[#efeeea] dark:border-[#2d214a] flex items-start gap-3 shadow-xs"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#6844c7] text-white flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-[13px] font-extrabold text-[#0b041d] dark:text-white">
                      {item.title}
                    </h3>
                    <p className="text-[12px] text-[#49454d] dark:text-[#cec0e4] leading-snug">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right Auth Card */}
        <section className="lg:col-span-7 bg-white dark:bg-[#170e2e] border border-[#efeeea] dark:border-[#2d214a] rounded-3xl shadow-xl overflow-hidden">
          <div className="bg-[#241b36] dark:bg-[#110824] px-6 py-4 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setAuthError(null);
              }}
              className={`flex-1 py-2.5 px-4 rounded-xl text-[13px] font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                tab === 'register'
                  ? 'bg-[#6844c7] text-white shadow-sm'
                  : 'text-[#cec0e4] hover:text-white hover:bg-white/10'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>Crear Cuenta</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setAuthError(null);
              }}
              className={`flex-1 py-2.5 px-4 rounded-xl text-[13px] font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                tab === 'login'
                  ? 'bg-[#6844c7] text-white shadow-sm'
                  : 'text-[#cec0e4] hover:text-white hover:bg-white/10'
              }`}
            >
              <LogIn className="w-4 h-4" />
              <span>Iniciar Sesión</span>
            </button>
          </div>

          <div className="p-6 sm:p-8 space-y-5">
            {authError && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-[12px] font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            {tab === 'register' ? (
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div className="flex flex-col sm:flex-row items-center gap-4 p-3.5 rounded-2xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#efeeea] dark:border-[#2d214a]">
                  <AvatarImage
                    src={avatarUrl}
                    name={fullName || 'Nuevo Lector'}
                    className="w-14 h-14 rounded-full"
                    textClassName="text-[16px]"
                  />
                  <div className="flex-1 text-center sm:text-left space-y-1.5">
                    <span className="text-[13px] font-bold text-[#0b041d] dark:text-white block">
                      Foto de perfil (opcional)
                    </span>
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-lg bg-[#6844c7] hover:bg-[#5028ad] text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>Subir foto</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAvatarUrl('')}
                        className="px-3 py-1.5 rounded-lg bg-[#eae8e4] dark:bg-[#241b36] text-[#1b1c1a] dark:text-white text-[11px] font-semibold cursor-pointer"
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
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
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
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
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
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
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
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                      Dirección de entrega
                    </label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Av. Larco 840"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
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
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Mínimo 4 caracteres"
                        className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPass((v) => !v)}
                        className="absolute right-3 text-[#7a757d] cursor-pointer"
                      >
                        {showRegPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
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
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repite tu contraseña"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 px-5 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white font-bold text-[14px] flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Crear Cuenta y Entrar a la Tienda</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                    Correo electrónico
                  </label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="tu-correo@ejemplo.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[14px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                    Contraseña
                  </label>
                  <div className="relative flex items-center">
                    <input
                      type={showLoginPass ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Ingresa tu contraseña"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[14px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass((v) => !v)}
                      className="absolute right-3 text-[#7a757d] cursor-pointer"
                    >
                      {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 px-5 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white font-bold text-[14px] flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Iniciar Sesión y Entrar</span>
                </button>
              </form>
            )}

            {/* Guest Skip */}
            <div className="pt-4 border-t border-[#efeeea] dark:border-[#2d214a] flex items-center justify-end">
              <button
                type="button"
                onClick={onContinueAsGuest}
                className="text-[12px] font-bold text-[#49454d] dark:text-[#cec0e4] hover:text-[#6844c7] dark:hover:text-white transition-colors cursor-pointer"
              >
                Continuar sin cuenta (Invitado) →
              </button>
            </div>
          </div>
        </section>
      </main>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleUploadPhoto}
        className="hidden"
      />
    </div>
  );
};
