import { useState, type PointerEvent } from 'react';
import { ChevronLeft, ChevronRight, ArrowDown, ArrowUp } from 'lucide-react';
import type { TouchControlAction } from '../game/systems/input';

interface TouchControlsProps {
  onControl: (action: TouchControlAction, active: boolean) => void;
}

interface PedalButtonProps {
  action: TouchControlAction;
  label: string;
  onControl: (action: TouchControlAction, active: boolean) => void;
  className: string;
  activeClassName: string;
  children: React.ReactNode;
}

function TouchPadButton({
  action,
  label,
  onControl,
  className,
  activeClassName,
  children,
}: PedalButtonProps) {
  const [pressed, setPressed] = useState(false);

  const handleDown = (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture issues on older mobile WebViews
    }
    setPressed(true);
    onControl(action, true);
  };

  const handleUp = (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setPressed(false);
    onControl(action, false);
  };

  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={handleDown}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onLostPointerCapture={handleUp}
      onContextMenu={(e) => e.preventDefault()}
      className={`touch-control-surface flex flex-col items-center justify-center rounded-xl transition-transform duration-75 focus:outline-none ${className} ${
        pressed ? `${activeClassName} scale-95` : 'mw-surface text-slate-100'
      }`}
    >
      {children}
    </button>
  );
}

export function TouchControls({ onControl }: TouchControlsProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between safe-bottom safe-sides pb-3 sm:pb-5">
      {/* Left thumb zone: steering */}
      <div className="pointer-events-auto flex items-center gap-2 sm:gap-3">
        <TouchPadButton
          action="left"
          label="Sola dön"
          onControl={onControl}
          className="h-16 w-16 sm:h-[72px] sm:w-[72px]"
          activeClassName="bg-amber-500/90 border border-amber-200 text-slate-950"
        >
          <ChevronLeft className="h-8 w-8 stroke-[2.5]" />
          <span className="text-[10px] font-semibold tracking-wide">SOL</span>
        </TouchPadButton>

        <TouchPadButton
          action="right"
          label="Sağa dön"
          onControl={onControl}
          className="h-16 w-16 sm:h-[72px] sm:w-[72px]"
          activeClassName="bg-amber-500/90 border border-amber-200 text-slate-950"
        >
          <ChevronRight className="h-8 w-8 stroke-[2.5]" />
          <span className="text-[10px] font-semibold tracking-wide">SAĞ</span>
        </TouchPadButton>
      </div>

      {/* Right thumb zone: separate Front Brake, Rear Brake, and Throttle */}
      <div className="pointer-events-auto flex items-end gap-2 sm:gap-2.5">
        <div className="flex flex-col gap-1.5">
          <TouchPadButton
            action="frontBrake"
            label="Ön fren"
            onControl={onControl}
            className="h-11 w-[68px] sm:h-12 sm:w-[74px]"
            activeClassName="bg-red-500/90 border border-red-300 text-white"
          >
            <span className="text-[10px] font-bold tracking-wide">ÖN FREN</span>
          </TouchPadButton>

          <TouchPadButton
            action="rearBrake"
            label="Arka fren"
            onControl={onControl}
            className="h-11 w-[68px] sm:h-12 sm:w-[74px]"
            activeClassName="bg-orange-500/90 border border-orange-200 text-slate-950"
          >
            <div className="flex items-center gap-0.5">
              <ArrowDown className="h-3.5 w-3.5 stroke-[2.5]" />
              <span className="text-[10px] font-bold tracking-wide">ARKA</span>
            </div>
          </TouchPadButton>
        </div>

        <TouchPadButton
          action="boost"
          label="Nitro"
          onControl={onControl}
          className="h-14 w-14 sm:h-16 sm:w-16"
          activeClassName="bg-cyan-400/90 border border-cyan-100 text-slate-950"
        >
          <span className="text-[10px] font-bold tracking-wide">NİTRO</span>
        </TouchPadButton>

        <TouchPadButton
          action="throttle"
          label="Gaz"
          onControl={onControl}
          className="h-[94px] w-[72px] sm:h-[102px] sm:w-20"
          activeClassName="bg-amber-500/90 border border-amber-200 text-slate-950"
        >
          <ArrowUp className="h-7 w-7 stroke-[2.5]" />
          <span className="text-[11px] font-bold tracking-wide">GAZ</span>
        </TouchPadButton>
      </div>
    </div>
  );
}
