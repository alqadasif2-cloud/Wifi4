import React from 'react';

interface CountryFlagProps {
  iso: string;
  className?: string;
}

function HStripes({ colors }: { colors: string[] }) {
  const h = 16 / colors.length;
  return (
    <>
      {colors.map((c, idx) => (
        <rect key={`${c}-${idx}`} x={0} y={idx * h} width={24} height={h + 0.05} fill={c} />
      ))}
    </>
  );
}

function VStripes({ colors }: { colors: string[] }) {
  const w = 24 / colors.length;
  return (
    <>
      {colors.map((c, idx) => (
        <rect key={`${c}-${idx}`} x={idx * w} y={0} width={w + 0.05} height={16} fill={c} />
      ))}
    </>
  );
}

function renderFlagBody(iso: string): React.ReactNode {
  switch (iso.toUpperCase()) {
    case 'YE':
      return <HStripes colors={['#CE1126', '#FFFFFF', '#000000']} />;
    case 'SA':
      return (
        <>
          <rect width={24} height={16} fill="#006C35" />
          <rect x={5} y={6} width={14} height={1.7} rx={0.8} fill="#FFFFFF" opacity={0.95} />
          <rect x={6.5} y={10.2} width={11} height={1.1} rx={0.5} fill="#FFFFFF" />
          <circle cx={17.5} cy={10.75} r={0.9} fill="#FFFFFF" />
        </>
      );
    case 'AE':
      return (
        <>
          <HStripes colors={['#00732F', '#FFFFFF', '#000000']} />
          <rect x={0} y={0} width={6.2} height={16} fill="#FF0000" />
        </>
      );
    case 'EG':
      return (
        <>
          <HStripes colors={['#CE1126', '#FFFFFF', '#000000']} />
          <path d="M12 6.2l1.1 1.6-0.5 1.8h-1.2l-0.5-1.8z" fill="#C09300" />
        </>
      );
    case 'IQ':
      return (
        <>
          <HStripes colors={['#CE1126', '#FFFFFF', '#000000']} />
          <rect x={6.5} y={7.2} width={11} height={1.7} rx={0.5} fill="#007A3D" />
        </>
      );
    case 'SY':
      return (
        <>
          <HStripes colors={['#CE1126', '#FFFFFF', '#000000']} />
          <circle cx={8.5} cy={8} r={1.3} fill="#007A3D" />
          <circle cx={15.5} cy={8} r={1.3} fill="#007A3D" />
        </>
      );
    case 'JO':
      return (
        <>
          <HStripes colors={['#000000', '#FFFFFF', '#007A3D']} />
          <polygon points="0,0 10.5,8 0,16" fill="#CE1126" />
          <circle cx={3.5} cy={8} r={1.25} fill="#FFFFFF" />
        </>
      );
    case 'PS':
      return (
        <>
          <HStripes colors={['#000000', '#FFFFFF', '#007A3D']} />
          <polygon points="0,0 9.5,8 0,16" fill="#CE1126" />
        </>
      );
    case 'SD':
      return (
        <>
          <HStripes colors={['#D21034', '#FFFFFF', '#000000']} />
          <polygon points="0,0 9.5,8 0,16" fill="#007229" />
        </>
      );
    case 'KW':
      return (
        <>
          <HStripes colors={['#007A3D', '#FFFFFF', '#CE1126']} />
          <polygon points="0,0 6.5,5.33 6.5,10.67 0,16" fill="#000000" />
        </>
      );
    case 'OM':
      return (
        <>
          <HStripes colors={['#FFFFFF', '#DB161B', '#008000']} />
          <rect x={0} y={0} width={6.8} height={16} fill="#DB161B" />
          <circle cx={3.4} cy={3.5} r={1.3} fill="#FFFFFF" />
        </>
      );
    case 'QA':
      return (
        <>
          <rect width={24} height={16} fill="#8A1538" />
          <polygon
            points="0,0 7,0 9,1.14 7,2.28 9,3.42 7,4.56 9,5.7 7,6.84 9,7.98 7,9.12 9,10.26 7,11.4 9,12.54 7,13.68 9,14.82 7,16 0,16"
            fill="#FFFFFF"
          />
        </>
      );
    case 'BH':
      return (
        <>
          <rect width={24} height={16} fill="#CE1126" />
          <polygon
            points="0,0 6.5,0 9,1.6 6.5,3.2 9,4.8 6.5,6.4 9,8 6.5,9.6 9,11.2 6.5,12.8 9,14.4 6.5,16 0,16"
            fill="#FFFFFF"
          />
        </>
      );
    case 'LB':
      return (
        <>
          <rect width={24} height={16} fill="#FFFFFF" />
          <rect x={0} y={0} width={24} height={3.8} fill="#ED1C24" />
          <rect x={0} y={12.2} width={24} height={3.8} fill="#ED1C24" />
          <polygon points="12,4.5 9.2,9.8 11,9.8 10.6,11.4 13.4,11.4 13,9.8 14.8,9.8" fill="#00A651" />
        </>
      );
    case 'LY':
      return (
        <>
          <rect x={0} y={0} width={24} height={4} fill="#E70013" />
          <rect x={0} y={4} width={24} height={8} fill="#000000" />
          <rect x={0} y={12} width={24} height={4} fill="#239E46" />
          <circle cx={11.5} cy={8} r={2.2} fill="#FFFFFF" />
          <circle cx={12.2} cy={8} r={1.8} fill="#000000" />
          <circle cx={14.3} cy={8} r={0.65} fill="#FFFFFF" />
        </>
      );
    case 'TN':
      return (
        <>
          <rect width={24} height={16} fill="#E70013" />
          <circle cx={12} cy={8} r={4.5} fill="#FFFFFF" />
          <circle cx={11.7} cy={8} r={2.7} fill="#E70013" />
          <circle cx={12.5} cy={8} r={2.1} fill="#FFFFFF" />
          <circle cx={13.4} cy={8} r={0.8} fill="#E70013" />
        </>
      );
    case 'DZ':
      return (
        <>
          <rect x={0} y={0} width={12} height={16} fill="#006233" />
          <rect x={12} y={0} width={12} height={16} fill="#FFFFFF" />
          <circle cx={12} cy={8} r={3.6} fill="#D21034" />
          <circle cx={13} cy={8} r={2.8} fill="#FFFFFF" />
          <circle cx={13.6} cy={8} r={0.9} fill="#D21034" />
        </>
      );
    case 'MA':
      return (
        <>
          <rect width={24} height={16} fill="#C1272D" />
          <polygon
            points="12,4.4 13.1,7.6 16.4,7.6 13.7,9.5 14.7,12.6 12,10.7 9.3,12.6 10.3,9.5 7.6,7.6 10.9,7.6"
            fill="none"
            stroke="#006233"
            strokeWidth={1.1}
          />
        </>
      );
    case 'MR':
      return (
        <>
          <rect width={24} height={16} fill="#00A95C" />
          <rect x={0} y={0} width={24} height={2.5} fill="#D01C1F" />
          <rect x={0} y={13.5} width={24} height={2.5} fill="#D01C1F" />
          <path d="M7.5 6.8a4.5 4.5 0 0 0 9 0 3.6 3.6 0 0 1-9 0z" fill="#FFD700" />
          <circle cx={12} cy={6.4} r={0.9} fill="#FFD700" />
        </>
      );
    case 'SO':
      return (
        <>
          <rect width={24} height={16} fill="#4189DD" />
          <polygon
            points="12,4 13.1,7.1 16.4,7.1 13.7,9 14.8,12 12,10.1 9.2,12 10.3,9 7.6,7.1 10.9,7.1"
            fill="#FFFFFF"
          />
        </>
      );
    case 'DJ':
      return (
        <>
          <HStripes colors={['#6AB2E7', '#12AD2B']} />
          <polygon points="0,0 10.5,8 0,16" fill="#FFFFFF" />
          <circle cx={3.6} cy={8} r={1.3} fill="#D7141A" />
        </>
      );
    case 'KM':
      return (
        <>
          <HStripes colors={['#FFD100', '#FFFFFF', '#EF3340', '#003DA5']} />
          <polygon points="0,0 9.5,8 0,16" fill="#3D8E33" />
          <circle cx={3.1} cy={8} r={2} fill="#FFFFFF" />
          <circle cx={3.8} cy={8} r={1.65} fill="#3D8E33" />
        </>
      );
    case 'TR':
      return (
        <>
          <rect width={24} height={16} fill="#E30A17" />
          <circle cx={9.5} cy={8} r={4} fill="#FFFFFF" />
          <circle cx={10.5} cy={8} r={3.2} fill="#E30A17" />
          <polygon
            points="14.5,6.1 15.1,7.6 16.7,7.6 15.4,8.5 15.9,10 14.5,9.1 13.1,10 13.6,8.5 12.3,7.6 13.9,7.6"
            fill="#FFFFFF"
          />
        </>
      );
    case 'US':
      return (
        <>
          <HStripes colors={['#B22234', '#FFFFFF', '#B22234', '#FFFFFF', '#B22234', '#FFFFFF', '#B22234']} />
          <rect x={0} y={0} width={10.5} height={9.2} fill="#3C3B6E" />
          {[2, 5, 8].map((x) =>
            [2, 4.6, 7.2].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r={0.55} fill="#FFFFFF" />)
          )}
        </>
      );
    case 'GB':
      return (
        <>
          <rect width={24} height={16} fill="#012169" />
          <path d="M0 0l24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth={3} />
          <path d="M0 0l24 16M24 0L0 16" stroke="#C8102E" strokeWidth={1.5} />
          <path d="M12 0v16M0 8h24" stroke="#FFFFFF" strokeWidth={4.2} />
          <path d="M12 0v16M0 8h24" stroke="#C8102E" strokeWidth={2.5} />
        </>
      );
    case 'DE':
      return <HStripes colors={['#000000', '#DD0000', '#FFCE00']} />;
    case 'FR':
      return <VStripes colors={['#0055A4', '#FFFFFF', '#EF4135']} />;
    case 'IT':
      return <VStripes colors={['#009246', '#FFFFFF', '#CE2B37']} />;
    case 'ES':
      return (
        <>
          <rect width={24} height={16} fill="#AA151B" />
          <rect x={0} y={4} width={24} height={8} fill="#F1BF00" />
          <rect x={5.5} y={6} width={2.2} height={3.5} rx={0.4} fill="#AA151B" opacity={0.85} />
        </>
      );
    case 'NL':
      return <HStripes colors={['#AE1C28', '#FFFFFF', '#21468B']} />;
    case 'BE':
      return <VStripes colors={['#000000', '#FDDA24', '#EF3340']} />;
    case 'CH':
      return (
        <>
          <rect width={24} height={16} fill="#D52B1E" />
          <rect x={10.2} y={3.5} width={3.6} height={9} fill="#FFFFFF" />
          <rect x={7.5} y={6.2} width={9} height={3.6} fill="#FFFFFF" />
        </>
      );
    case 'AT':
      return <HStripes colors={['#ED2939', '#FFFFFF', '#ED2939']} />;
    case 'SE':
      return (
        <>
          <rect width={24} height={16} fill="#006AA7" />
          <rect x={7} y={0} width={3.2} height={16} fill="#FECC00" />
          <rect x={0} y={6.4} width={24} height={3.2} fill="#FECC00" />
        </>
      );
    case 'NO':
      return (
        <>
          <rect width={24} height={16} fill="#BA0C2F" />
          <rect x={6.4} y={0} width={4.2} height={16} fill="#FFFFFF" />
          <rect x={0} y={5.9} width={24} height={4.2} fill="#FFFFFF" />
          <rect x={7.5} y={0} width={2} height={16} fill="#00205B" />
          <rect x={0} y={7} width={24} height={2} fill="#00205B" />
        </>
      );
    case 'GR':
      return (
        <>
          <HStripes colors={['#0D5EAF', '#FFFFFF', '#0D5EAF', '#FFFFFF', '#0D5EAF', '#FFFFFF', '#0D5EAF']} />
          <rect x={0} y={0} width={9.5} height={9.2} fill="#0D5EAF" />
          <rect x={3.8} y={0} width={1.9} height={9.2} fill="#FFFFFF" />
          <rect x={0} y={3.7} width={9.5} height={1.9} fill="#FFFFFF" />
        </>
      );
    case 'PL':
      return <HStripes colors={['#FFFFFF', '#DC143C']} />;
    case 'RU':
      return <HStripes colors={['#FFFFFF', '#0039A6', '#D52B1E']} />;
    case 'UA':
      return <HStripes colors={['#005BBB', '#FFD500']} />;
    case 'CA':
      return (
        <>
          <rect x={0} y={0} width={6} height={16} fill="#FF0000" />
          <rect x={6} y={0} width={12} height={16} fill="#FFFFFF" />
          <rect x={18} y={0} width={6} height={16} fill="#FF0000" />
          <polygon points="12,4 13.4,7.2 15.8,6.8 14.3,9.2 15.2,10.8 12.6,10.4 12.6,12.4 11.4,12.4 11.4,10.4 8.8,10.8 9.7,9.2 8.2,6.8 10.6,7.2" fill="#FF0000" />
        </>
      );
    case 'AU':
      return (
        <>
          <rect width={24} height={16} fill="#00008B" />
          <path d="M0 0l10 7M10 0L0 7" stroke="#FFFFFF" strokeWidth={1.6} />
          <path d="M5 0v7M0 3.5h10" stroke="#FF0000" strokeWidth={1.2} />
          <circle cx={18} cy={4} r={0.85} fill="#FFFFFF" />
          <circle cx={16} cy={8.5} r={0.85} fill="#FFFFFF" />
          <circle cx={20} cy={7.5} r={0.85} fill="#FFFFFF" />
          <circle cx={18.5} cy={12} r={0.95} fill="#FFFFFF" />
          <circle cx={6} cy={12} r={1.25} fill="#FFFFFF" />
        </>
      );
    case 'IN':
      return (
        <>
          <HStripes colors={['#FF9933', '#FFFFFF', '#138808']} />
          <circle cx={12} cy={8} r={2} fill="none" stroke="#000080" strokeWidth={0.8} />
          <circle cx={12} cy={8} r={0.5} fill="#000080" />
        </>
      );
    case 'PK':
      return (
        <>
          <rect x={0} y={0} width={6} height={16} fill="#FFFFFF" />
          <rect x={6} y={0} width={18} height={16} fill="#01411C" />
          <circle cx={14.5} cy={8} r={3.8} fill="#FFFFFF" />
          <circle cx={15.6} cy={7.3} r={3.2} fill="#01411C" />
          <circle cx={17.2} cy={6.2} r={0.75} fill="#FFFFFF" />
        </>
      );
    case 'BD':
      return (
        <>
          <rect width={24} height={16} fill="#006A4E" />
          <circle cx={10.5} cy={8} r={4.2} fill="#F42A41" />
        </>
      );
    case 'IR':
      return (
        <>
          <HStripes colors={['#239F40', '#FFFFFF', '#DA0000']} />
          <circle cx={12} cy={8} r={1.4} fill="#DA0000" />
        </>
      );
    case 'CN':
      return (
        <>
          <rect width={24} height={16} fill="#DE2910" />
          <polygon points="4.8,3 5.5,5 7.6,5 5.9,6.2 6.5,8.2 4.8,7 3.1,8.2 3.7,6.2 2,5 4.1,5" fill="#FFDE00" />
          <circle cx={9.5} cy={3} r={0.65} fill="#FFDE00" />
          <circle cx={11} cy={5} r={0.65} fill="#FFDE00" />
          <circle cx={10.8} cy={7.4} r={0.65} fill="#FFDE00" />
          <circle cx={9.2} cy={9.1} r={0.65} fill="#FFDE00" />
        </>
      );
    case 'JP':
      return (
        <>
          <rect width={24} height={16} fill="#FFFFFF" />
          <circle cx={12} cy={8} r={4.3} fill="#BC002D" />
        </>
      );
    case 'KR':
      return (
        <>
          <rect width={24} height={16} fill="#FFFFFF" />
          <circle cx={12} cy={8} r={3.6} fill="#CD2E3A" />
          <path d="M8.4 8a3.6 3.6 0 0 0 7.2 0 1.8 1.8 0 0 1-3.6 0 1.8 1.8 0 0 0-3.6 0z" fill="#0047A0" />
        </>
      );
    case 'MY':
      return (
        <>
          <HStripes colors={['#CC0001', '#FFFFFF', '#CC0001', '#FFFFFF', '#CC0001', '#FFFFFF', '#CC0001']} />
          <rect x={0} y={0} width={11.5} height={9.2} fill="#010066" />
          <circle cx={4.8} cy={4.6} r={2.5} fill="#FFCC00" />
          <circle cx={5.7} cy={4.6} r={2} fill="#010066" />
          <circle cx={8.2} cy={4.6} r={1} fill="#FFCC00" />
        </>
      );
    case 'ID':
      return <HStripes colors={['#CE1126', '#FFFFFF']} />;
    case 'PH':
      return (
        <>
          <HStripes colors={['#0038A8', '#CE1126']} />
          <polygon points="0,0 10.5,8 0,16" fill="#FFFFFF" />
          <circle cx={3.6} cy={8} r={1.6} fill="#FCD116" />
        </>
      );
    case 'ET':
      return (
        <>
          <HStripes colors={['#078930', '#FCDD09', '#DA121A']} />
          <circle cx={12} cy={8} r={3.1} fill="#0F47AF" />
          <circle cx={12} cy={8} r={1.3} fill="none" stroke="#FCDD09" strokeWidth={0.8} />
        </>
      );
    case 'NG':
      return <VStripes colors={['#008751', '#FFFFFF', '#008751']} />;
    case 'KE':
      return (
        <>
          <HStripes colors={['#000000', '#BB0000', '#006600']} />
          <rect x={0} y={4.8} width={24} height={0.9} fill="#FFFFFF" />
          <rect x={0} y={10.3} width={24} height={0.9} fill="#FFFFFF" />
          <ellipse cx={12} cy={8} rx={2.2} ry={3.9} fill="#BB0000" stroke="#FFFFFF" strokeWidth={0.6} />
        </>
      );
    case 'ZA':
      return (
        <>
          <HStripes colors={['#E03C31', '#001489']} />
          <path d="M0 0l9.5 8L0 16M9.5 8H24" stroke="#FFFFFF" strokeWidth={3.8} fill="none" />
          <path d="M0 0l9.5 8L0 16M9.5 8H24" stroke="#007749" strokeWidth={2.5} fill="none" />
          <polygon points="0,2.5 6.8,8 0,13.5" fill="#000000" stroke="#FFB81C" strokeWidth={0.9} />
        </>
      );
    case 'BR':
      return (
        <>
          <rect width={24} height={16} fill="#009B3A" />
          <polygon points="12,2 21.5,8 12,14 2.5,8" fill="#FEDF00" />
          <circle cx={12} cy={8} r={3.2} fill="#002776" />
          <path d="M9.1 7.6c2 0.2 3.9 0.7 5.8 1.5" stroke="#FFFFFF" strokeWidth={0.75} fill="none" />
        </>
      );
    default:
      return (
        <>
          <rect width={24} height={16} fill="#E2E8F0" />
          <circle cx={12} cy={8} r={3} fill="#94A3B8" />
        </>
      );
  }
}

export const CountryFlag: React.FC<CountryFlagProps> = ({ iso, className = 'h-4 w-6' }) => {
  return (
    <svg
      viewBox="0 0 24 16"
      className={`${className} shrink-0 overflow-hidden rounded-[3px] ring-1 ring-black/10`}
      aria-hidden="true"
    >
      {renderFlagBody(iso)}
    </svg>
  );
};
