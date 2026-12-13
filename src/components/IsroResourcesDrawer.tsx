import React, { useState } from 'react';
import {
  BookOpen,
  Compass,
  Cpu,
  Orbit,
  Radio,
  ShieldAlert,
  X,
} from 'lucide-react';

interface IsroResourcesDrawerProps {
  open: boolean;
  onClose: () => void;
}

type ResourceTab = 'ursc' | 'istrac' | 'leos' | 'inspace' | 'missions2026';

export const IsroResourcesDrawer: React.FC<IsroResourcesDrawerProps> = ({ open, onClose }) => {
  const [tab, setTab] = useState<ResourceTab>('ursc');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65">
      <button
        type="button"
        aria-label="Close ISRO & IN-SPACe resources drawer"
        onClick={onClose}
        className="flex-1 cursor-default"
      />
      <aside className="w-full max-w-2xl bg-[#070c18] border-l border-slate-800 h-full flex flex-col shadow-2xl">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4 bg-[#0a1020]">
          <div className="space-y-0.5">
            <div className="text-[11px] font-mono text-amber-300 font-semibold">
              ISRO URSC · ISTRAC · LEOS · IN-SPACe
            </div>
            <h2 className="text-lg font-display font-bold text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-cyan-400" />
              Indian Small-Satellite &amp; Orbital Operations Reference Hub
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close resources drawer"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="px-6 py-3 border-b border-slate-800 bg-[#060a14] flex flex-wrap gap-1.5">
          {[
            { id: 'ursc' as ResourceTab, label: 'URSC Bus Standards', icon: Cpu },
            { id: 'istrac' as ResourceTab, label: 'ISTRAC & IDRSS RF', icon: Radio },
            { id: 'leos' as ResourceTab, label: 'LEOS Optics & ADCS', icon: Compass },
            { id: 'inspace' as ResourceTab, label: 'IN-SPACe 5-Yr Rules', icon: ShieldAlert },
            { id: 'missions2026' as ResourceTab, label: '2026 Missions', icon: Orbit },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono rounded-lg border transition-colors ${
                  active
                    ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200 font-semibold'
                    : 'bg-[#0a1020] border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-sm text-slate-300">
          {tab === 'ursc' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#0b1222] border border-slate-800 space-y-2">
                <h3 className="text-base font-display font-semibold text-white">
                  U R Rao Satellite Centre (URSC), Bengaluru — Small-Satellite Bus Standards
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  URSC defines mechanical, electrical power, thermal, and avionics verification baselines for Indian nanosatellite (INS / 3U–6U) and microsatellite (IMS-1/2 / 12U) platforms launched aboard PSLV and SSLV.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-lg bg-[#0a1020] border border-slate-800 space-y-1">
                  <div className="font-mono text-cyan-300 font-semibold">ISL 3U SSO Baseline</div>
                  <div className="text-slate-300">Envelope: 10 × 10 × 30 cm · Mass ≤ 4.5 kg</div>
                  <div className="text-slate-400">20 W GaAs TJ deployable panels · 40 Wh Li-Ion pack · 360 MB/day S-Band downlink</div>
                </div>
                <div className="p-3.5 rounded-lg bg-[#0a1020] border border-slate-800 space-y-1">
                  <div className="font-mono text-emerald-300 font-semibold">Li-Ion Eclipse DoD Limit</div>
                  <div className="text-slate-300">Mandatory LEO Design Limit: DoD ≤ 20%</div>
                  <div className="text-slate-400">Guarantees &gt;11,000 eclipse cycles (~2+ years at 500 km SSO) with automatic load-shedding below 75% SoC.</div>
                </div>
                <div className="p-3.5 rounded-lg bg-[#0a1020] border border-slate-800 space-y-1">
                  <div className="font-mono text-amber-300 font-semibold">Thermal Survival Envelope</div>
                  <div className="text-slate-300">Li-Ion Cells: +5°C to +35°C · Avionics: −20°C to +45°C</div>
                  <div className="text-slate-400">Kapton foil survival heaters cut in automatically whenever internal bus temperature falls below +5.0°C during 35-min umbra.</div>
                </div>
                <div className="p-3.5 rounded-lg bg-[#0a1020] border border-slate-800 space-y-1">
                  <div className="font-mono text-purple-300 font-semibold">Avionics &amp; FDIR Standard</div>
                  <div className="text-slate-300">3.3V / 5V / 12V Regulated EPS Rails</div>
                  <div className="text-slate-400">Isolated I²C (EPS/Mag/Temp), SPI (VNIR Camera/FRAM), UART (S-Band/UHF/GNSS), TMR voting &amp; hardware watchdog.</div>
                </div>
              </div>
            </div>
          )}

          {tab === 'istrac' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#0b1222] border border-slate-800 space-y-2">
                <h3 className="text-base font-display font-semibold text-white">
                  ISTRAC Global Ground Network &amp; IDRSS-1 GEO Data Relay
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  ISRO Telemetry, Tracking and Command Network (headquartered at Peenya, Bengaluru) operates global S/X-Band antennas supporting CCSDS 133.0-B-2 telemetry and telecommand framing with ≥ +3.0 dB Eb/N0 link margin at 10° elevation.
                </p>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-800">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-[#0b1222] text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="p-2.5">Station</th>
                      <th className="p-2.5">Coordinates</th>
                      <th className="p-2.5 text-right">Dish G/T</th>
                      <th className="p-2.5 text-right">Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 text-slate-200">
                    <tr><td className="p-2.5 text-emerald-300 font-semibold">BLR Peenya HQ</td><td className="p-2.5">13.03°N, 77.51°E</td><td className="p-2.5 text-right">21.5 dB/K</td><td className="p-2.5 text-right">Primary TT&amp;C / MOX</td></tr>
                    <tr><td className="p-2.5 text-cyan-300">LKO Lucknow</td><td className="p-2.5">26.91°N, 80.95°E</td><td className="p-2.5 text-right">19.0 dB/K</td><td className="p-2.5 text-right">Northern Arc TT&amp;C</td></tr>
                    <tr><td className="p-2.5 text-purple-300">MAU Mauritius</td><td className="p-2.5">20.23°S, 57.50°E</td><td className="p-2.5 text-right">20.2 dB/K</td><td className="p-2.5 text-right">Indian Ocean Tracking</td></tr>
                    <tr><td className="p-2.5 text-amber-300">BRU Brunei</td><td className="p-2.5">4.94°N, 114.95°E</td><td className="p-2.5 text-right">19.8 dB/K</td><td className="p-2.5 text-right">SE Asia Ascent / Pass</td></tr>
                    <tr><td className="p-2.5 text-blue-300">SVL Svalbard</td><td className="p-2.5">78.23°N, 15.41°E</td><td className="p-2.5 text-right">22.0 dB/K</td><td className="p-2.5 text-right">Polar SSO High-Rate</td></tr>
                    <tr className="bg-purple-950/20"><td className="p-2.5 text-purple-300 font-semibold">IDRSS-1 GEO</td><td className="p-2.5">0.00°N, 83.00°E</td><td className="p-2.5 text-right">S/Ka Relay</td><td className="p-2.5 text-right">Continuous GEO Relay</td></tr>
                  </tbody>
                </table>
              </div>

              <div className="p-3.5 rounded-lg bg-[#0a1020] border border-slate-800 text-xs space-y-1 font-mono">
                <div className="text-cyan-300 font-semibold">RF Link Budget Parameters</div>
                <div className="text-slate-300">• S-Band TT&amp;C: 2245 MHz · 1–2 Mbps QPSK · FSPL = 20log₁₀(d) + 20log₁₀(f) + 92.45</div>
                <div className="text-slate-300">• X-Band Payload: 8210 MHz · 12.5+ Mbps DVB-S2 / CCSDS AOS · BER 10⁻⁶ Coded</div>
              </div>
            </div>
          )}

          {tab === 'leos' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#0b1222] border border-slate-800 space-y-2">
                <h3 className="text-base font-display font-semibold text-white">
                  Laboratory for Electro-Optics Systems (LEOS), Bengaluru
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  LEOS builds India’s flight-qualified attitude sensors (Star Trackers, Digital Sun Sensors, Earth Horizon Sensors) and miniature electro-optical imaging assemblies for CubeSats, SpaDeX, and Earth observation satellites.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-lg bg-[#0a1020] border border-slate-800 space-y-1">
                  <div className="font-mono text-purple-300 font-semibold">LEOS Micro Star Sensor (MSS)</div>
                  <div className="text-slate-300">Cross-boresight Accuracy: 10–18 arcsec (3σ)</div>
                  <div className="text-slate-400">Update Rate: 5–10 Hz · Lost-in-space catalog matching · Power ~1.2 W</div>
                </div>
                <div className="p-3.5 rounded-lg bg-[#0a1020] border border-slate-800 space-y-1">
                  <div className="font-mono text-amber-300 font-semibold">Digital Fine Sun Sensor (DFSS)</div>
                  <div className="text-slate-300">Accuracy: &lt; 0.05° · 120° × 120° FOV</div>
                  <div className="text-slate-400">Used for rapid sun acquisition after B-Dot detumbling (m = −k·dB/dt) and Eclipse Safe Mode hold.</div>
                </div>
                <div className="p-3.5 rounded-lg bg-[#0a1020] border border-slate-800 space-y-1 sm:col-span-2">
                  <div className="font-mono text-cyan-300 font-semibold">VNIR Optical Payload Trade (500 km SSO)</div>
                  <div className="text-slate-300">10 m Ground Sample Distance (GSD) · ~20–40 km Swath · 12-bit Radiometric Depth</div>
                  <div className="text-slate-400">With 3:1 CCSDS-122 compression, 180 seconds of nadir capture produces ~340 MB/day, matching the 360 MB/day ISTRAC S-Band downlink ceiling.</div>
                </div>
              </div>
            </div>
          )}

          {tab === 'inspace' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#0b1222] border border-amber-500/35 space-y-2">
                <h3 className="text-base font-display font-semibold text-white">
                  IN-SPACe Authorization &amp; 5-Year Orbital Debris Deorbit Compliance
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Under India’s Space Policy and IN-SPACe Norms, Guidelines and Procedures (NGP), every Indian Non-Governmental Entity (NGE) and academic CubeSat mission must verify end-of-life deorbit and collision-avoidance compliance before launch authorization.
                </p>
              </div>

              <ul className="space-y-2.5 text-xs">
                <li className="p-3 rounded-lg bg-[#0a1020] border border-slate-800">
                  <span className="font-mono text-emerald-300 font-semibold">1. Post-Mission Disposal (≤ 5 Years):</span>{' '}
                  Spacecraft below 500 km LEO naturally decay within 5 years under moderate solar flux; missions above 550 km require a drag sail or electric propulsion (EP) deorbit maneuver.
                </li>
                <li className="p-3 rounded-lg bg-[#0a1020] border border-slate-800">
                  <span className="font-mono text-cyan-300 font-semibold">2. Passivation &amp; Battery Venting:</span>{' '}
                  Deplete all stored energy sources (reaction wheels spun down, EP xenon tanks vented, battery charging isolated) at End-of-Life to prevent orbital breakup.
                </li>
                <li className="p-3 rounded-lg bg-[#0a1020] border border-slate-800">
                  <span className="font-mono text-amber-300 font-semibold">3. WPC / ITU Frequency &amp; RF Hold:</span>{' '}
                  Enforce mandatory 45-minute post-deployment RF silence timer after P-POD ejection and coordinate S/X-Band spectrum filings through WPC &amp; ITU.
                </li>
                <li className="p-3 rounded-lg bg-[#0a1020] border border-slate-800">
                  <span className="font-mono text-purple-300 font-semibold">4. Conjunction Assessment (IS4OM):</span>{' '}
                  Register ephemeris with ISRO System for Safe &amp; Sustainable Space Operations Management (IS4OM) in Bengaluru for conjunction screening.
                </li>
              </ul>
            </div>
          )}

          {tab === 'missions2026' && (
            <div className="space-y-3 text-xs">
              <div className="p-4 rounded-xl bg-[#0b1222] border border-purple-500/35 space-y-1.5">
                <div className="font-mono text-purple-300 font-semibold">PSLV-C60 / SpaDeX (SDX-01 Chaser &amp; SDX-02 Target)</div>
                <p className="text-slate-300 leading-relaxed">
                  470 km, 55.0° circular orbit demonstrating India’s indigenous Bharatiya Docking System (BDS), laser rangefinder/Rendezvous Sensor closed-loop approach from 15 m to 3 m to rigid capture, and inter-satellite electrical power transfer.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#0b1222] border border-cyan-500/35 space-y-1.5">
                <div className="font-mono text-cyan-300 font-semibold">PSLV-C63 / TDS-01 (Technology Demonstrator Satellite-01)</div>
                <p className="text-slate-300 leading-relaxed">
                  520 km, 97.5° SSO qualifying high-thrust indigenous 300 mN Hall-effect Electric Propulsion (EP) for orbit-raising/station-keeping alongside Quantum Key Distribution (QKD) secure optical/RF links to SAC Ahmedabad &amp; ISTRAC Bengaluru.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#0b1222] border border-emerald-500/35 space-y-1.5">
                <div className="font-mono text-emerald-300 font-semibold">Bharatiya Antariksh Station (BAS-1) &amp; POEM-4</div>
                <p className="text-slate-300 leading-relaxed">
                  BAS-1 targets a 400 km, 51.6° LEO co-orbit for modular crewed docking and microgravity research, while POEM-4 (380 km, 55.0°) repurposes the spent PSLV PS4 stage into a 3-axis stabilized hosted payload platform for IN-SPACe startups.
                </p>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
