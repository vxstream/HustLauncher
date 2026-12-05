import type { ReactNode, SVGProps } from 'react'
import { createElement } from 'react'
import grassBlock from '../assets/block-textures/grass_block_top.png'
import diamondOre from '../assets/block-textures/diamond_ore.png'
import stoneBlock from '../assets/block-textures/stone.png'
import dirtBlock from '../assets/block-textures/dirt.png'
import planksOak from '../assets/block-textures/oak_planks.png'
import craftingTable from '../assets/block-textures/crafting_table_top.png'
import furnaceBlock from '../assets/block-textures/furnace_top.png'
import diamondBlock from '../assets/block-textures/diamond_block.png'
import emeraldBlock from '../assets/block-textures/emerald_block.png'
import goldBlock from '../assets/block-textures/gold_block.png'
import ironBlock from '../assets/block-textures/iron_block.png'
import fabricLogo from '../assets/loader-logos/fabric.png'
import neoforgeLogo from '../assets/loader-logos/neoforge.png'

type P = SVGProps<SVGSVGElement> & { size?: number }

const base = (p: P, children: ReactNode): React.JSX.Element => {
  const { size = 18, ...rest } = p
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...rest}>
      {children}
    </svg>
  )
}

export const IHome = (p: P) => base(p, <><path d="M3 11l9-8 9 8" /><path d="M5 10v10h5v-6h4v6h5V10" /></>)
export const IBox = (p: P) => base(p, <><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /><path d="M4 7.5L12 12l8-4.5M12 12v9" /></>)
export const IUser = (p: P) => base(p, <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></>)
export const IUsers = (p: P) => base(p, <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6" /><path d="M16 4.6a3.5 3.5 0 010 6.8M18 14.3c2.2.7 3.5 2.6 3.5 5.7" /></>)
export const IGear = (p: P) => base(p, <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z" /></>)
export const IInfo = (p: P) => base(p, <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.01" /></>)
export const IPlay = (p: P) => base(p, <path d="M7 4.5v15l12-7.5z" fill="currentColor" />)
export const IChevron = (p: P) => base(p, <path d="M6 9l6 6 6-6" />)
export const IClose = (p: P) => base(p, <path d="M6 6l12 12M18 6L6 18" />)
export const IMin = (p: P) => base(p, <path d="M5 12h14" />)
export const IMax = (p: P) => base(p, <rect x="5" y="5" width="14" height="14" rx="1.5" />)
export const IRestore = (p: P) => base(p, <><rect x="4.5" y="8.5" width="11" height="11" rx="1.5" /><path d="M8.5 8.5v-3a1 1 0 011-1h9a1 1 0 011 1v9a1 1 0 01-1 1h-3" /></>)
export const ISearch = (p: P) => base(p, <><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></>)
export const IFolder = (p: P) => base(p, <path d="M3 7a2 2 0 012-2h4l2 2.5h8a2 2 0 012 2V18a2 2 0 01-2 2H5a2 2 0 01-2-2z" />)
export const IPlus = (p: P) => base(p, <path d="M12 5v14M5 12h14" />)
export const IDots = (p: P) => base(p, <><circle cx="5" cy="12" r="1.3" fill="currentColor" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /><circle cx="19" cy="12" r="1.3" fill="currentColor" /></>)
export const IEye = (p: P) => base(p, <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>)
export const ICheck = (p: P) => base(p, <path d="M5 12.5l4.5 4.5L19 7.5" />)
export const ITrash = (p: P) => base(p, <><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></>)
export const IDownload = (p: P) => base(p, <><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></>)
export const IUpload = (p: P) => base(p, <><path d="M12 16V5M7 9l5-5 5 5M5 20h14" /></>)
export const IWarn = (p: P) => base(p, <><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18v.01" /></>)
export const ILink = (p: P) => base(p, <><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" /></>)
export const IEdit = (p: P) => base(p, <><path d="M4 20h4L19 9l-4-4L4 16z" /></>)
export const IRefresh = (p: P) => base(p, <><path d="M20 11a8 8 0 10-2.3 6.1" /><path d="M20 4v7h-7" /></>)
export const IPuzzle = (p: P) => base(p, <path d="M10 4a2 2 0 114 0v2h4v4h-2a2 2 0 100 4h2v4h-4v-2a2 2 0 10-4 0v2H6v-4h2a2 2 0 100-4H6V6h4z" />)
export const IImage = (p: P) => base(p, <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="1.8" /><path d="M21 16l-5-5-8 8" /></>)
export const ISun = (p: P) => base(p, <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19" /></>)
export const ICoffee = (p: P) => base(p, <><path d="M4 9h13v5a5 5 0 01-5 5H9a5 5 0 01-5-5z" /><path d="M17 10h2a2 2 0 010 4h-2M8 3v3M12 3v3" /></>)
export const IArrowRight = (p: P) => base(p, <path d="M5 12h14M12 5l7 7-7 7" />)
export const IShield = (p: P) => base(p, <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />)
export const IGlobe = (p: P) => base(p, <><circle cx="12" cy="12" r="10" /><path d="M2 12h20M12 2a15.3 15.3 0 010 20M12 2a15.3 15.3 0 000 20" /></>)
export const ICloud = (p: P) => base(p, <path d="M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z" />)
export const IStar = (p: P) => base(p, <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />)
export const IHeart = (p: P) => base(p, <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />)
export const IBell = (p: P) => base(p, <><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 01-3.46 0" /></>)

/** Original Hust logo with H and diagonal slashes */
export function Logo({ size = 28, className }: { size?: number; className?: string }): React.JSX.Element {
  return (
    <svg width={size * 45 / 55} height={size} viewBox="0 0 45 55" fill="none" className={className}>
      <path d="M45 8.5L0 39.5V47.5L45 17.5V8.5Z" fill="#6B3BCB" />
      <path d="M45 19.5V44.5L32 53.5V28.5L45 19.5Z" fill="#C7C5E2" />
      <path d="M45 0V6L32 15.5V0H45Z" fill="#C7C5E2" />
      <path d="M13 28.5L0 37V10.5L13 0V28.5Z" fill="#C7C5E2" />
      <path d="M13 41.5V54.5H0V49.5L13 41.5Z" fill="#C7C5E2" />
    </svg>
  )
}

/** Loader logos using inline SVG */
const VanillaLogo = ({ size = 48 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 128 128">
    <defs><linearGradient id="vg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#5FA33B"/><stop offset="100%" stopColor="#3D7425"/></linearGradient></defs>
    <path d="M20 98v-78h88v78z" fill="url(#vg)" stroke="#2D5018" strokeWidth="3"/>
    <rect x="30" y="30" width="20" height="20" fill="#3D7425" stroke="#2D5018" strokeWidth="1.5"/>
    <rect x="60" y="30" width="20" height="20" fill="#3D7425" stroke="#2D5018" strokeWidth="1.5"/>
    <rect x="90" y="30" width="20" height="20" fill="#3D7425" stroke="#2D5018" strokeWidth="1.5"/>
    <rect x="30" y="60" width="80" height="28" fill="#3D7425" stroke="#2D5018" strokeWidth="1.5"/>
  </svg>
)

const FabricLogo = ({ size = 48 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 128 128">
    <defs><linearGradient id="fg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#C9B38A"/><stop offset="100%" stopColor="#A9916A"/></linearGradient></defs>
    <circle cx="64" cy="64" r="50" fill="url(#fg)" stroke="#8B754F" strokeWidth="4"/>
    <path d="M64 24v80M24 64h80" stroke="#8B754F" strokeWidth="6" strokeLinecap="round"/>
    <circle cx="64" cy="64" r="18" fill="#8B754F"/>
  </svg>
)

const ForgeLogo = ({ size = 48 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 128 128">
    <defs><linearGradient id="fog" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#6B7280"/><stop offset="100%" stopColor="#374151"/></linearGradient></defs>
    <rect x="14" y="14" width="100" height="100" rx="12" fill="url(#fog)" stroke="#1F2937" strokeWidth="4"/>
    <path d="M32 64h64M64 32v64" stroke="#1F2937" strokeWidth="8" strokeLinecap="round"/>
    <circle cx="64" cy="64" r="10" fill="#1F2937"/>
  </svg>
)

const NeoForgeLogo = ({ size = 48 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 128 128">
    <defs><linearGradient id="ng" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#F59E0B"/><stop offset="100%" stopColor="#C2410C"/></linearGradient></defs>
    <ellipse cx="64" cy="64" rx="48" ry="38" fill="url(#ng)" stroke="#9A3412" strokeWidth="4"/>
    <path d="M32 64h64M64 32v64" stroke="#9A3412" strokeWidth="7" strokeLinecap="round"/>
    <ellipse cx="64" cy="64" rx="8" ry="6" fill="#9A3412"/>
  </svg>
)

const QuiltLogo = ({ size = 48 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 128 128">
    <defs><linearGradient id="qg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#9B7BE8"/><stop offset="100%" stopColor="#5F46A0"/></linearGradient></defs>
    <path d="M64 14c27.7 0 50 22.3 50 50s-22.3 50-50 50-50-22.3-50-50 22.3-50 50-50z" fill="url(#qg)" stroke="#4A3880" strokeWidth="4"/>
    <path d="M48 48l32 32M80 48l-32 32" stroke="#fff" strokeWidth="6" strokeLinecap="round"/>
  </svg>
)

/** Block icons for instances - inline SVG */
const GrassBlock = ({ size = 40 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64"><rect fill="#8DB53C" width="64" height="64"/><rect fill="#5D9D1D" width="64" height="12" y="0"/></svg>
)
const DiamondOre = ({ size = 40 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64"><rect fill="#888" width="64" height="64"/><circle fill="#0FF" cx="16" cy="16" r="5"/><circle fill="#0FF" cx="48" cy="20" r="4"/><circle fill="#0FF" cx="20" cy="48" r="4"/><circle fill="#0FF" cx="50" cy="50" r="5"/></svg>
)
const Stone = ({ size = 40 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64"><rect fill="#777" width="64" height="64"/><path fill="#666" d="M0 16h64M0 32h64M0 48h64"/></svg>
)
const Dirt = ({ size = 40 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64"><rect fill="#8B5E3C" width="64" height="64"/><circle fill="#7A4F34" cx="12" cy="12" r="6"/><circle fill="#966A42" cx="48" cy="20" r="5"/><circle fill="#7A4F34" cx="20" cy="48" r="5"/></svg>
)
const PlanksOak = ({ size = 40 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64"><rect fill="#C19A6B" width="64" height="64"/><path fill="#A67C52" d="M0 0h64M0 16h64M0 32h64M0 48h64" strokeWidth="1"/></svg>
)
const CraftingTable = ({ size = 40 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64"><rect fill="#8B5E3C" width="64" height="64"/><rect fill="#5D3A1A" x="8" y="8" width="16" height="16"/><rect fill="#5D3A1A" x="40" y="8" width="16" height="16"/><rect fill="#5D3A1A" x="8" y="40" width="16" height="16"/><rect fill="#5D3A1A" x="40" y="40" width="16" height="16"/></svg>
)
const Furnace = ({ size = 40 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64"><rect fill="#555" width="64" height="64"/><rect fill="#333" x="8" y="8" width="48" height="16" rx="4"/><circle fill="#F80" cx="32" cy="40" r="8"/><circle fill="#FC0" cx="32" cy="40" r="5"/></svg>
)
const Chest = ({ size = 40 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64"><path fill="#8B5E3C" d="M8 48h48L56 16H8z"/><path fill="#A67C52" d="M8 48h48L56 16H8z" strokeWidth="1" stroke="#5D3A1A"/><circle fill="#4A2F1A" cx="48" cy="32" r="4"/></svg>
)
const DiamondBlock = ({ size = 40 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64"><rect fill="#0FF" width="64" height="64"/><path fill="#0CC" d="M0 20h64M0 40h64"/><path fill="#0AA" d="M20 0v64M40 0v64"/></svg>
)
const EmeraldBlock = ({ size = 40 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64"><rect fill="#0F0" width="64" height="64"/><path fill="#0C0" d="M0 20h64M0 40h64"/><path fill="#0A0" d="M20 0v64M40 0v64"/></svg>
)
const GoldBlock = ({ size = 40 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64"><rect fill="#FFD700" width="64" height="64"/><path fill="#CCAA00" d="M0 20h64M0 40h64"/><path fill="#AA8800" d="M20 0v64M40 0v64"/></svg>
)
const IronBlock = ({ size = 40 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64"><rect fill="#DDD" width="64" height="64"/><path fill="#AAA" d="M0 20h64M0 40h64"/><path fill="#888" d="M20 0v64M40 0v64"/></svg>
)

const loaderComponents: Record<string, React.ComponentType<{ size?: number }>> = {
  vanilla: VanillaLogo,
  fabric: FabricLogo,
  quilt: QuiltLogo,
  forge: ForgeLogo,
  neoforge: NeoForgeLogo,
}

const OfficialFabricLogo = ({ size = 48 }: { size?: number }) => <img src={fabricLogo} width={size} height={size} style={{ objectFit: 'contain' }} />
const OfficialNeoForgeLogo = ({ size = 48 }: { size?: number }) => <img src={neoforgeLogo} width={size} height={size} style={{ objectFit: 'contain' }} />
loaderComponents.fabric = OfficialFabricLogo
loaderComponents.neoforge = OfficialNeoForgeLogo

export function LoaderIcon({ type, size = 48 }: { type: string; size?: number }): React.JSX.Element {
  const Comp = loaderComponents[type] || loaderComponents.vanilla
  return <Comp size={size} />
}

const blockComponents: Record<string, React.ComponentType<{ size?: number }>> = {
  grass_block: ({ size = 40 }) => <img src={grassBlock} width={size} height={size} style={{ imageRendering: 'pixelated', objectFit: 'contain' }} />,
  diamond_ore: ({ size = 40 }) => <img src={diamondOre} width={size} height={size} style={{ imageRendering: 'pixelated', objectFit: 'contain' }} />,
  stone: ({ size = 40 }) => <img src={stoneBlock} width={size} height={size} style={{ imageRendering: 'pixelated', objectFit: 'contain' }} />,
  dirt: ({ size = 40 }) => <img src={dirtBlock} width={size} height={size} style={{ imageRendering: 'pixelated', objectFit: 'contain' }} />,
  planks_oak: ({ size = 40 }) => <img src={planksOak} width={size} height={size} style={{ imageRendering: 'pixelated', objectFit: 'contain' }} />,
  crafting_table: ({ size = 40 }) => <img src={craftingTable} width={size} height={size} style={{ imageRendering: 'pixelated', objectFit: 'contain' }} />,
  furnace: ({ size = 40 }) => <img src={furnaceBlock} width={size} height={size} style={{ imageRendering: 'pixelated', objectFit: 'contain' }} />,
  diamond_block: ({ size = 40 }) => <img src={diamondBlock} width={size} height={size} style={{ imageRendering: 'pixelated', objectFit: 'contain' }} />,
  emerald_block: ({ size = 40 }) => <img src={emeraldBlock} width={size} height={size} style={{ imageRendering: 'pixelated', objectFit: 'contain' }} />,
  gold_block: ({ size = 40 }) => <img src={goldBlock} width={size} height={size} style={{ imageRendering: 'pixelated', objectFit: 'contain' }} />,
  iron_block: ({ size = 40 }) => <img src={ironBlock} width={size} height={size} style={{ imageRendering: 'pixelated', objectFit: 'contain' }} />,
}

export const INSTANCE_ICONS = ['grass_block', 'diamond_ore', 'stone', 'dirt', 'planks_oak', 'crafting_table', 'furnace', 'diamond_block', 'emerald_block', 'gold_block', 'iron_block'] as const

export function BlockIcon({ type, size = 40 }: { type?: string; size?: number }): React.JSX.Element {
  const blockName = type && blockComponents[type] ? type : 'grass_block'
  const Comp = blockComponents[blockName] || blockComponents.grass_block
  return <Comp size={size} />
}

export function Avatar({ type, size = 36 }: { type: string; size?: number }): React.JSX.Element {
  const bg = type === 'elyby' ? '#3B6CF0' : type === 'microsoft' ? '#4CAF6A' : '#7C3AED'
  const letter = type === 'elyby' ? 'E' : type === 'microsoft' ? 'M' : 'P'
  return (
    <div style={{ width: size, height: size, borderRadius: 8, background: bg, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: size * 0.5, color: '#fff', flex: 'none' }}>
      {letter}
    </div>
  )
}
