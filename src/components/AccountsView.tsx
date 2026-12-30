import { Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import type { CompanyAccount } from '../types';
import { COMPANY_ROLE_LABELS } from '../constants';
import { SUPER_ADMIN_EMAIL } from '../firebase';

interface AccountsViewProps {
  accounts: CompanyAccount[];
  totalFleetRecords: number;
  onAdd: () => void;
  onEdit: (account: CompanyAccount) => void;
  onToggleActive: (account: CompanyAccount) => Promise<void>;
  onDelete: (account: CompanyAccount) => void;
  onOpenResetData: () => void;
}

export function AccountsView({
  accounts,
  totalFleetRecords,
  onAdd,
  onEdit,
  onToggleActive,
  onDelete,
  onOpenResetData,
}: AccountsViewProps) {
  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Menaxhimi i qasjes për Delivery Express
            </h2>
            <p className="text-xs text-slate-600 mt-1 max-w-2xl leading-relaxed">
              Vetëm llogaria kryesore{' '}
              <span className="font-mono font-medium text-slate-900">
                {SUPER_ADMIN_EMAIL}
              </span>{' '}
              mund të krijojë llogari të reja me username dhe fjalëkalim (ose email Google)
              për punonjësit e Delivery Express. Fjalëkalimet ruhen të enkriptuara në
              Firebase Authentication dhe nuk ruhen kurrë në databazë.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-orange-500 rounded-lg hover:bg-orange-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Krijo llogari
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500 bg-slate-50/70">
                <th className="py-3 px-5">Emri & Hyrja</th>
                <th className="py-3 px-4">Departamenti</th>
                <th className="py-3 px-4">Roli</th>
                <th className="py-3 px-4">Statusi</th>
                <th className="py-3 px-5 text-right">Veprime</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {/* Protected Super Admin row */}
              <tr className="bg-slate-50/40">
                <td className="py-3.5 px-5 whitespace-nowrap">
                  <p className="font-medium text-slate-900">Administratori Kryesor</p>
                  <p className="font-mono text-xs text-slate-600 mt-0.5">
                    {SUPER_ADMIN_EMAIL}
                  </p>
                </td>
                <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                  Drejtoria
                </td>
                <td className="py-3.5 px-4 font-medium text-orange-600 whitespace-nowrap">
                  Pronar (Super Admin)
                </td>
                <td className="py-3.5 px-4 text-emerald-700 font-medium whitespace-nowrap">
                  Aktive
                </td>
                <td className="py-3.5 px-5 text-right text-xs text-slate-400 whitespace-nowrap">
                  E mbrojtur
                </td>
              </tr>

              {accounts.map((acc) => (
                <tr key={acc.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3.5 px-5 whitespace-nowrap">
                    <p className="font-medium text-slate-900">{acc.fullName}</p>
                    <p className="font-mono text-xs text-slate-500 mt-0.5">
                      {acc.username ? `@${acc.username} · ` : ''}
                      {acc.email}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                    {acc.department || '—'}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <p
                      className={`font-medium ${
                        acc.role === 'shofer' ? 'text-[#1F3159]' : 'text-slate-700'
                      }`}
                    >
                      {COMPANY_ROLE_LABELS[acc.role]}
                    </p>
                    {acc.role === 'shofer' && acc.driverName && (
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Shofer: {acc.driverName}
                      </p>
                    )}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onToggleActive(acc)}
                      className={`text-xs font-medium underline-offset-2 hover:underline cursor-pointer ${
                        acc.active ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {acc.active ? 'Aktive' : 'Çaktivizuar'}
                    </button>
                  </td>
                  <td className="py-3.5 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEdit(acc)}
                        className="p-1.5 text-slate-500 hover:text-orange-600 hover:bg-orange-50 rounded-md transition-colors cursor-pointer"
                        title="Ndrysho"
                        aria-label="Ndrysho llogarinë"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(acc)}
                        className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                        title="Fshi"
                        aria-label="Fshi llogarinë"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {accounts.length === 0 && (
          <div className="px-6 py-8 border-t border-slate-100 text-center">
            <p className="text-xs text-slate-500">
              Ende nuk keni shtuar llogari të tjera për kompaninë. Vetëm{' '}
              <span className="font-mono text-slate-700">{SUPER_ADMIN_EMAIL}</span>{' '}
              ka qasje aktualisht.
            </p>
          </div>
        )}
      </div>

      {/* Super Admin Data Deletion Section */}
      <div className="bg-white border border-red-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-sm font-semibold text-red-800">
            Fshirja e të dhënave të flotës
          </h3>
          <p className="text-xs text-slate-600 mt-1 max-w-xl leading-relaxed">
            Fshini në masë veturat, mirëmbajtjen, furnizimet e karburantit ose shoferët
            (aktualisht <span className="font-mono font-medium tabular-nums">{totalFleetRecords}</span>{' '}
            regjistra). Llogaritë e kompanisë mbeten të paprekura.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenResetData}
          disabled={totalFleetRecords === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
          Fshi të dhënat
        </button>
      </div>
    </div>
  );
}
