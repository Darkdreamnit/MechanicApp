import React from 'react';
import { BookOpen, Car, Cpu, HelpCircle, Search, Shield, ShieldCheck, User } from 'lucide-react';
import type { ActiveTab } from './Header';

interface MobileNavProps {
  activeTab: ActiveTab;
  onNavigate: (tab: ActiveTab) => void;
  isAdmin: boolean;
  isModerator: boolean;
}

export function MobileNav({ activeTab, onNavigate, isAdmin, isModerator }: MobileNavProps) {
  const items: Array<{ id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'lookup', label: 'Lookup', icon: Search },
    { id: 'obd-codes', label: 'OBD2', icon: Cpu },
    { id: 'guides', label: 'Guides', icon: BookOpen },
    { id: 'needs-help', label: 'Help', icon: HelpCircle },
    { id: 'garage', label: 'Garage', icon: Car },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  if (isAdmin) {
    items.push({ id: 'admin', label: 'Admin', icon: Shield });
  } else if (isModerator) {
    items.push({ id: 'moderate', label: 'Moderate', icon: ShieldCheck });
  }

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0B0D10]/95 backdrop-blur-md border-t border-white/10 pb-safe print:hidden"
      aria-label="Mobile bottom navigation"
    >
      <div className={`grid ${isAdmin || isModerator ? 'grid-cols-7' : 'grid-cols-6'} h-[58px] items-center overflow-hidden`}>
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`min-h-[48px] min-w-0 px-0.5 flex flex-col items-center justify-center gap-0.5 transition-colors ${
                active ? 'text-[#F97316]' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="max-w-full truncate text-[10px] sm:text-[11px] font-medium tracking-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
