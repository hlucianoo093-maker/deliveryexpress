import React, { useState } from 'react';
import { Eye, EyeOff, ShieldCheck, Truck, Users, Wrench } from 'lucide-react';
import { BRAND_LOGO_URL, HERO_FLEET_IMAGE } from '../constants';
import { FIREBASE_AUTH_PROVIDERS_URL } from '../firebase';
import { PWAInstallButton } from './PWAInstallButton';

interface SignInViewProps {
  onPasswordSignIn: (identifier: string, password: string) => Promise<void>;
  error: string | null;
  providerDisabled?: boolean;
}

export function SignInView({
  onPasswordSignIn,
  error,
  providerDisabled = false,
}: SignInViewProps) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) return;
    setSubmitting(true);
    try {
      await onPasswordSignIn(identifier.trim(), password);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white grid lg:grid-cols-2 items-stretch">
      {/* Left column: Authentication */}
      <div className="flex flex-col justify-between p-8 sm:p-12 lg:p-16">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="h-9 px-2.5 rounded-lg bg-[#1F3159] flex items-center justify-center shrink-0 border-b-2 border-orange-500">
              <img
                src={BRAND_LOGO_URL}
                alt="DE"
                className="h-4 w-auto object-contain select-none"
              />
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-[#1F3159] whitespace-nowrap">
              Delivery Express
            </span>
          </div>
          <PWAInstallButton variant="inline" />
        </div>

        <div className="max-w-md w-full my-10">
          <p className="text-sm font-semibold text-orange-600 mb-2.5">
            Sistemi i Menaxhimit të Flotës
          </p>
          <h1
            className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-[1.15] mb-7"
            style={{ textWrap: 'balance' }}
          >
            Hyni në llogarinë e Delivery Express
          </h1>

          {error && (
            <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 space-y-1.5">
              <p>{error}</p>
              {providerDisabled && (
                <a
                  href={FIREBASE_AUTH_PROVIDERS_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block text-xs font-medium text-red-800 underline hover:text-red-900"
                >
                  Hap Firebase Console për të aktivizuar Email/Password
                </a>
              )}
            </div>
          )}

          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-identifier"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Username ose email
              </label>
              <input
                id="login-identifier"
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="p.sh. arben ose emri@gmail.com"
                required
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Fjalëkalimi
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Shkruani fjalëkalimin"
                  required
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label={showPassword ? 'Fshih fjalëkalimin' : 'Shfaq fjalëkalimin'}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-orange-500 rounded-lg hover:bg-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? 'Duke u kyçur...' : 'Hyr'}
            </button>
          </form>

          <div className="mt-9 pt-7 border-t border-slate-200 grid sm:grid-cols-3 gap-5">
            <div>
              <div className="flex items-center gap-2 text-slate-900 font-medium text-xs mb-1">
                <ShieldCheck className="w-4 h-4 text-orange-500" />
                Afatet
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Sinjalizime për sigurim, kontroll teknik dhe leje drejtimi.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-slate-900 font-medium text-xs mb-1">
                <Wrench className="w-4 h-4 text-orange-500" />
                Mirëmbajtje
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Historik i plotë servisesh, riparimesh dhe kilometrazhi.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-slate-900 font-medium text-xs mb-1">
                <Users className="w-4 h-4 text-orange-500" />
                Orare & Njoftime
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Menaxhim i ditëve të lira dhe njoftimeve për shoferët.
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-400">
          © {new Date().getFullYear()} Delivery Express · Platformë e brendshme e flotës
        </p>
      </div>

      {/* Right column: Fleet photography */}
      <div className="hidden lg:block relative bg-slate-900 overflow-hidden min-h-[540px]">
        {!imgFailed ? (
          <img
            src={HERO_FLEET_IMAGE}
            alt="Flota e veturave Delivery Express në qendrën logjistike"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#1F3159] via-slate-900 to-[#0F172A] flex items-center justify-center">
            <Truck className="w-20 h-20 text-white/20" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/90 via-[#1F3159]/35 to-transparent" />
        <div className="absolute bottom-0 inset-x-0 p-12 text-white">
          <img
            src={BRAND_LOGO_URL}
            alt="Delivery Express"
            className="h-10 w-auto object-contain mb-5 select-none"
          />
          <p className="text-sm text-white/75 mb-2">Logjistikë dhe transport ekspres</p>
          <p className="font-display text-2xl font-semibold leading-snug max-w-lg">
            Çdo furgon, shofer dhe kilometër i organizuar në një vend të vetëm.
          </p>
        </div>
      </div>
    </div>
  );
}
