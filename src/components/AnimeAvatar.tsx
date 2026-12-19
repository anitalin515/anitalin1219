import React from 'react';
import {
  CHARACTER_STYLES,
  getGenderLabel,
  getStyleHairColor,
} from '../data/gameCatalog';
import type { CharacterStyle, Gender } from '../types/game';

interface AnimeAvatarProps {
  gender: Gender;
  style: CharacterStyle;
  size?: number;
  className?: string;
}

export const AnimeAvatar: React.FC<AnimeAvatarProps> = ({
  gender,
  style,
  size = 64,
  className = '',
}) => {
  const def = CHARACTER_STYLES[style];
  const hair = getStyleHairColor(def, gender);
  const eyeColor =
    style === 'cute'
      ? '#EC4899'
      : style === 'youthful'
      ? '#0284C7'
      : style === 'sexy'
      ? '#E11D48'
      : style === 'handsome'
      ? '#F59E0B'
      : '#7C3AED';

  if (gender === 'cartoon') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 80 80"
        fill="none"
        className={className}
        aria-label={`${getGenderLabel(gender)}${def.label}賽車手頭像`}
      >
        {/* Background crest */}
        <rect
          x="2"
          y="2"
          width="76"
          height="76"
          rx="16"
          fill={def.suitColor}
          stroke={def.accentColor}
          strokeWidth="3"
        />
        <path d="M10 74 L28 6 L38 6 L20 74 Z" fill={def.primaryColor} opacity="0.45" />

        {/* Cartoon racing bib/body */}
        <path
          d="M15 76 C18 60 28 55 40 55 C52 55 62 60 65 76 Z"
          fill={def.primaryColor}
          stroke="#0F172A"
          strokeWidth="2.5"
        />
        <path d="M31 56 L40 69 L49 56 Z" fill={def.secondaryColor} />

        {/* Round cartoon mascot ears */}
        <circle cx="22" cy="24" r="10" fill={hair} stroke="#0F172A" strokeWidth="2.5" />
        <circle cx="22" cy="24" r="5" fill={def.secondaryColor} />
        <circle cx="58" cy="24" r="10" fill={hair} stroke="#0F172A" strokeWidth="2.5" />
        <circle cx="58" cy="24" r="5" fill={def.secondaryColor} />

        {/* Oversized expressive cartoon head */}
        <ellipse
          cx="40"
          cy="41"
          rx="21"
          ry="18"
          fill={hair}
          stroke="#0F172A"
          strokeWidth="2.6"
        />
        <ellipse cx="40" cy="45" rx="14" ry="11" fill="#FFF7ED" />

        {/* Big bubbly cartoon eyes */}
        <ellipse cx="31" cy="39" rx="5" ry="5.6" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
        <ellipse cx="49" cy="39" rx="5" ry="5.6" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
        <circle cx="32" cy="39.5" r="2.8" fill={eyeColor} />
        <circle cx="48" cy="39.5" r="2.8" fill={eyeColor} />
        <circle cx="30.8" cy="37.8" r="1.2" fill="#FFFFFF" />
        <circle cx="46.8" cy="37.8" r="1.2" fill="#FFFFFF" />

        {/* Rosy cheeks */}
        <ellipse cx="24" cy="46" rx="3.8" ry="2.2" fill="#FB7185" opacity="0.65" />
        <ellipse cx="56" cy="46" rx="3.8" ry="2.2" fill="#FB7185" opacity="0.65" />

        {/* Cute button nose & happy cartoon mouth */}
        <ellipse cx="40" cy="44" rx="2.6" ry="1.9" fill="#0F172A" />
        <path
          d="M35 48 Q40 53 45 48"
          stroke="#0F172A"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* Style signature accessory */}
        {style === 'cute' && (
          <path
            d="M32 23 L40 14 L48 23"
            fill={def.primaryColor}
            stroke="#FFFFFF"
            strokeWidth="1.8"
          />
        )}
        {style === 'youthful' && (
          <path d="M24 26 Q40 16 56 26 L58 29 Q40 21 22 29 Z" fill={def.accentColor} />
        )}
        {style === 'sexy' && (
          <path
            d="M25 32 L36 33 L36 36 L25 35 Z M55 32 L44 33 L44 36 L55 35 Z"
            fill="#0F172A"
            opacity="0.55"
          />
        )}
        {style === 'handsome' && (
          <rect x="26" y="22" width="28" height="5" rx="2.5" fill={def.accentColor} stroke="#0F172A" strokeWidth="1.5" />
        )}
        {style === 'elite' && (
          <polygon
            points="30,22 34,11 40,18 46,11 50,22"
            fill="#F59E0B"
            stroke="#0F172A"
            strokeWidth="1.6"
          />
        )}
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      className={className}
      aria-label={`${getGenderLabel(gender)}${def.label}賽車手頭像`}
    >
      {/* Background crest */}
      <rect
        x="2"
        y="2"
        width="76"
        height="76"
        rx="16"
        fill={def.suitColor}
        stroke={def.accentColor}
        strokeWidth="3"
      />
      {/* Racing stripe */}
      <path d="M10 74 L28 6 L38 6 L20 74 Z" fill={def.primaryColor} opacity="0.45" />

      {/* Shoulders / Racing Suit */}
      <path
        d="M16 76 C18 60 28 56 40 56 C52 56 62 60 64 76 Z"
        fill={def.primaryColor}
      />
      <path d="M32 56 L40 70 L48 56 Z" fill={def.secondaryColor} />

      {/* Back Hair for female */}
      {gender === 'female' && (
        <path
          d="M21 30 C16 42 18 58 24 62 L56 62 C62 58 64 42 59 30 Z"
          fill={hair}
        />
      )}

      {/* Neck & Face */}
      <rect x="35" y="48" width="10" height="10" rx="4" fill="#FCD9C6" />
      <path
        d="M25 32 C25 20 55 20 55 32 C55 46 47 54 40 54 C33 54 25 46 25 32 Z"
        fill="#FDE6D8"
      />

      {/* Expressive Anime Eyes */}
      <ellipse cx="33" cy="36" rx="3.4" ry={style === 'sexy' ? 2.5 : 3.6} fill={eyeColor} />
      <ellipse cx="47" cy="36" rx="3.4" ry={style === 'sexy' ? 2.5 : 3.6} fill={eyeColor} />
      <circle cx="32" cy="34.8" r="1.1" fill="#FFFFFF" />
      <circle cx="46" cy="34.8" r="1.1" fill="#FFFFFF" />

      {/* Eyelashes / Brows */}
      {style === 'handsome' || style === 'elite' ? (
        <>
          <path d="M28 30 L37 32" stroke={hair} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M52 30 L43 32" stroke={hair} strokeWidth="2.2" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d="M29 31 Q33 29 37 31" stroke={hair} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M43 31 Q47 29 51 31" stroke={hair} strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}

      {/* Blush for cute / youthful */}
      {(style === 'cute' || style === 'youthful') && (
        <>
          <ellipse cx="29" cy="41" rx="3" ry="1.5" fill="#FB7185" opacity="0.45" />
          <ellipse cx="51" cy="41" rx="3" ry="1.5" fill="#FB7185" opacity="0.45" />
        </>
      )}

      {/* Mouth */}
      {style === 'cute' || style === 'youthful' ? (
        <path d="M36 45 Q40 49 44 45" stroke="#BE123C" strokeWidth="2" strokeLinecap="round" />
      ) : style === 'sexy' ? (
        <path d="M36 46 Q40 48 45 44.5" stroke="#E11D48" strokeWidth="2" strokeLinecap="round" />
      ) : (
        <path d="M36 46 L44 45" stroke="#78350F" strokeWidth="2" strokeLinecap="round" />
      )}

      {/* Front Hair Bangs */}
      <path
        d={
          gender === 'male'
            ? 'M23 34 C22 18 35 14 40 14 C48 14 58 19 57 34 L53 26 L46 31 L40 24 L34 31 L27 25 Z'
            : 'M22 35 C22 17 34 13 40 13 C47 13 58 17 58 35 L52 24 L47 32 L40 25 L33 32 L28 24 Z'
        }
        fill={hair}
      />

      {/* Style Signature Accessory */}
      {style === 'cute' && (
        <>
          <polygon points="24,18 28,8 34,16" fill={def.primaryColor} stroke="#FFF" strokeWidth="1.5" />
          <polygon points="56,18 52,8 46,16" fill={def.primaryColor} stroke="#FFF" strokeWidth="1.5" />
        </>
      )}
      {style === 'youthful' && (
        <path d="M24 22 Q40 14 56 22 L59 25 Q40 18 21 25 Z" fill={def.accentColor} />
      )}
      {style === 'sexy' && (
        <path
          d="M27 32 L36 33 L38 38 L27 37 Z M53 32 L44 33 L42 38 L53 37 Z"
          fill="#0F172A"
          opacity="0.35"
        />
      )}
      {style === 'handsome' && (
        <rect x="26" y="21" width="28" height="4" rx="2" fill={def.accentColor} />
      )}
      {style === 'elite' && (
        <polygon
          points="30,15 35,7 40,13 45,7 50,15"
          fill="#F59E0B"
          stroke="#FEF3C7"
          strokeWidth="1.2"
        />
      )}
    </svg>
  );
};
