import React, { useEffect, useState } from 'react';
import { CalendarClock, CreditCard, PieChart, PiggyBank } from 'lucide-react';
import { Tabs } from '../components/ui';
import BudgetsPage from './BudgetsPage';
import DebtsPage from './DebtsPage';
import SavingsPage from './SavingsPage';
import FixedPaymentsPage from './FixedPaymentsPage';

export type PlanHubSection = 'presupuestos' | 'deudas' | 'ahorros' | 'pagos_fijos';

export interface PlanHubPageProps {
  initialSection?: PlanHubSection;
}

export const PlanHubPage: React.FC<PlanHubPageProps> = ({ initialSection = 'presupuestos' }) => {
  const [section, setSection] = useState<PlanHubSection>(initialSection);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-10 -mx-1 bg-[#FAF8FF]/95 px-1 py-1 backdrop-blur-sm">
        <Tabs
          value={section}
          onChange={setSection}
          items={[
            { id: 'presupuestos', label: 'Presupuestos', icon: <PieChart className="h-3.5 w-3.5" /> },
            { id: 'deudas', label: 'Deudas', icon: <CreditCard className="h-3.5 w-3.5" /> },
            { id: 'ahorros', label: 'Ahorros', icon: <PiggyBank className="h-3.5 w-3.5" /> },
            { id: 'pagos_fijos', label: 'Pagos fijos', icon: <CalendarClock className="h-3.5 w-3.5" /> },
          ]}
        />
      </div>

      {section === 'presupuestos' && <BudgetsPage />}
      {section === 'deudas' && <DebtsPage />}
      {section === 'ahorros' && <SavingsPage />}
      {section === 'pagos_fijos' && <FixedPaymentsPage />}
    </div>
  );
};

export default PlanHubPage;
