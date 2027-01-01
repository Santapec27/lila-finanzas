import React from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Calculator,
  CalendarClock,
  ChevronRight,
  CreditCard,
  Lock,
  PieChart,
  PiggyBank,
  Settings,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { useMobileApp } from '../context/MobileAppContext';
import { Badge, Button, Card, SectionHeader } from '../components/ui';
import { setPendingReportsTab } from './ReportsPage';

interface MenuItemDef {
  id: string;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
  iconBg: string;
  onClick: () => void;
}

export const MoreHubPage: React.FC = () => {
  const { profile, accounts, debtsData, savingsData, setRoute, lockApp } = useMobileApp();

  const primaryItems: MenuItemDef[] = [
    {
      id: 'informes',
      label: 'Informes y Cierre',
      subtitle: 'Cierre mensual, conciliación, gráficas y exportación PDF/Excel',
      icon: <BarChart3 className="h-5 w-5" />,
      iconBg: 'bg-lilac-100 text-[#7C5CFA]',
      onClick: () => {
        setPendingReportsTab('cierre');
        setRoute('informes');
      },
    },
    {
      id: 'calculadora',
      label: 'Calculadora Financiera',
      subtitle: 'Porcentajes, 4x1000, crédito, intereses, ahorro y 50/30/20',
      icon: <Calculator className="h-5 w-5" />,
      iconBg: 'bg-[#FDEBF2] text-[#D13F74]',
      onClick: () => {
        setPendingReportsTab('calculadoras');
        setRoute('informes');
      },
    },
    {
      id: 'configuracion',
      label: 'Configuración',
      subtitle: 'Perfil, ciclo financiero, PIN local, categorías y respaldos JSON',
      icon: <Settings className="h-5 w-5" />,
      iconBg: 'bg-[#F0E8FF] text-[#6B46C1]',
      onClick: () => setRoute('configuracion'),
    },
  ];

  const sectionItems: MenuItemDef[] = [
    {
      id: 'cuentas',
      label: 'Mis cuentas',
      subtitle: `${accounts.length} cuenta${accounts.length === 1 ? '' : 's'} activa${accounts.length === 1 ? '' : 's'}`,
      icon: <Wallet className="h-5 w-5" />,
      iconBg: 'bg-lilac-100 text-[#7C5CFA]',
      onClick: () => setRoute('cuentas'),
    },
    {
      id: 'movimientos',
      label: 'Movimientos',
      subtitle: 'Gastos, ingresos, transferencias y recurrentes',
      icon: <ArrowLeftRight className="h-5 w-5" />,
      iconBg: 'bg-emerald-50 text-emerald-600',
      onClick: () => setRoute('movimientos'),
    },
    {
      id: 'presupuestos',
      label: 'Presupuestos',
      subtitle: 'Límite global y metas por categoría',
      icon: <PieChart className="h-5 w-5" />,
      iconBg: 'bg-amber-50 text-amber-600',
      onClick: () => setRoute('presupuestos'),
    },
    {
      id: 'deudas',
      label: 'Mis deudas',
      subtitle: `${debtsData.summary.active_count} activa${debtsData.summary.active_count === 1 ? '' : 's'}`,
      icon: <CreditCard className="h-5 w-5" />,
      iconBg: 'bg-[#FDEBF2] text-[#D13F74]',
      onClick: () => setRoute('deudas'),
    },
    {
      id: 'ahorros',
      label: 'Mis ahorros',
      subtitle: `${savingsData.summary.active_count} meta${savingsData.summary.active_count === 1 ? '' : 's'} activa${savingsData.summary.active_count === 1 ? '' : 's'}`,
      icon: <PiggyBank className="h-5 w-5" />,
      iconBg: 'bg-emerald-50 text-emerald-600',
      onClick: () => setRoute('ahorros'),
    },
    {
      id: 'pagos_fijos',
      label: 'Pagos fijos',
      subtitle: 'Calendario mensual, vencidos y recordatorios',
      icon: <CalendarClock className="h-5 w-5" />,
      iconBg: 'bg-[#F0E8FF] text-[#6B46C1]',
      onClick: () => setRoute('pagos_fijos'),
    },
  ];

  const renderItem = (item: MenuItemDef) => (
    <button
      key={item.id}
      type="button"
      onClick={item.onClick}
      className="flex min-h-[60px] w-full items-center gap-3.5 rounded-2xl border border-[#ECE5F9] bg-white p-3.5 text-left shadow-sm transition active:scale-[0.99] active:bg-lilac-50"
    >
      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${item.iconBg}`}
      >
        {item.icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-plum-900">{item.label}</p>
        <p className="line-clamp-1 text-xs text-lavender-600">{item.subtitle}</p>
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-lavender-400" />
    </button>
  );

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Más opciones"
        subtitle={
          profile.name
            ? `Hola, ${profile.name} — accede a todos los apartados`
            : 'Accede a informes, calculadoras y configuración'
        }
      />

      {/* Primary tools */}
      <div className="space-y-2.5">
        <p className="px-1 text-[11px] font-bold uppercase tracking-wide text-lavender-500">
          Herramientas y ajustes
        </p>
        {primaryItems.map(renderItem)}
      </div>

      {/* All sections quick access */}
      <div className="space-y-2.5">
        <p className="px-1 text-[11px] font-bold uppercase tracking-wide text-lavender-500">
          Apartados financieros
        </p>
        {sectionItems.map(renderItem)}
      </div>

      {/* App info, privacy & quick lock */}
      <Card className="space-y-3 bg-gradient-to-br from-[#F5F0FF] to-[#FDEBF2]">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl gradient-lilac text-white shadow-soft">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-plum-900">Lila Finanzas Móvil</p>
              <p className="text-[11px] text-lavender-600">Versión 1.0.0 · COP</p>
            </div>
          </div>
          <Badge variant="green">
            <ShieldCheck className="h-3 w-3" />
            Offline
          </Badge>
        </div>
        <p className="text-xs leading-relaxed text-plum-700">
          100 % privada y offline — tus datos viven únicamente en este dispositivo.
        </p>
        {profile.has_pin_lock && (
          <Button
            variant="pink"
            fullWidth
            icon={<Lock className="h-4 w-4" />}
            onClick={lockApp}
          >
            Bloquear aplicación ahora
          </Button>
        )}
      </Card>
    </div>
  );
};

export default MoreHubPage;
