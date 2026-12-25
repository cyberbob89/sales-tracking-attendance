export interface ThemeDefinition {
  id: string;
  name: string;
  type: 'light' | 'dark';
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    neutral: string;
    bg: string;
    surface: string;
    text: string;
    textMuted: string;
    border: string;
  };
}

export const THEMES: ThemeDefinition[] = [
  // 1. Light
  {
    id: 'light',
    name: 'Light',
    type: 'light',
    colors: {
      primary: '#570df8',
      secondary: '#f000b8',
      accent: '#37cdbe',
      neutral: '#3d4451',
      bg: '#ffffff',
      surface: '#f8fafc',
      text: '#1e293b',
      textMuted: '#64748b',
      border: 'rgba(0, 0, 0, 0.1)',
    },
  },
  // 2. Dark
  {
    id: 'dark',
    name: 'Dark',
    type: 'dark',
    colors: {
      primary: '#0d9488',
      secondary: '#0f766e',
      accent: '#14b8a6',
      neutral: '#18181b',
      bg: '#09090b',
      surface: '#121215',
      text: '#f4f4f5',
      textMuted: '#a1a1aa',
      border: 'rgba(255, 255, 255, 0.08)',
    },
  },
  // 3. Cupcake
  {
    id: 'cupcake',
    name: 'Cupcake',
    type: 'light',
    colors: {
      primary: '#65c3c8',
      secondary: '#ef9fbc',
      accent: '#eeaf3a',
      neutral: '#291334',
      bg: '#faf7f5',
      surface: '#efeae6',
      text: '#291334',
      textMuted: '#7c6986',
      border: 'rgba(41, 19, 52, 0.12)',
    },
  },
  // 4. Bumblebee
  {
    id: 'bumblebee',
    name: 'Bumblebee',
    type: 'light',
    colors: {
      primary: '#e0a82e',
      secondary: '#f9d72f',
      accent: '#18182f',
      neutral: '#18182f',
      bg: '#ffffff',
      surface: '#fef9c3',
      text: '#18182f',
      textMuted: '#71717a',
      border: 'rgba(224, 168, 46, 0.25)',
    },
  },
  // 5. Emerald
  {
    id: 'emerald',
    name: 'Emerald',
    type: 'light',
    colors: {
      primary: '#66cc8a',
      secondary: '#377cfb',
      accent: '#ea5234',
      neutral: '#333c4d',
      bg: '#ffffff',
      surface: '#f0fdf4',
      text: '#064e3b',
      textMuted: '#047857',
      border: 'rgba(102, 204, 138, 0.3)',
    },
  },
  // 6. Corporate
  {
    id: 'corporate',
    name: 'Corporate',
    type: 'light',
    colors: {
      primary: '#4b6bfb',
      secondary: '#7b92b2',
      accent: '#67cba0',
      neutral: '#181a2a',
      bg: '#ffffff',
      surface: '#f8fafc',
      text: '#181a2a',
      textMuted: '#64748b',
      border: 'rgba(75, 107, 251, 0.2)',
    },
  },
  // 7. Synthwave
  {
    id: 'synthwave',
    name: 'Synthwave',
    type: 'dark',
    colors: {
      primary: '#e779c1',
      secondary: '#58c7f3',
      accent: '#f3cc30',
      neutral: '#20134e',
      bg: '#1a103c',
      surface: '#261552',
      text: '#fbf5ff',
      textMuted: '#c4b5fd',
      border: 'rgba(231, 121, 193, 0.25)',
    },
  },
  // 8. Retro
  {
    id: 'retro',
    name: 'Retro',
    type: 'light',
    colors: {
      primary: '#ef9995',
      secondary: '#a4cbb4',
      accent: '#ebdc99',
      neutral: '#7d7259',
      bg: '#ece3ca',
      surface: '#e4d8b4',
      text: '#282425',
      textMuted: '#78716c',
      border: 'rgba(125, 114, 89, 0.2)',
    },
  },
  // 9. Cyberpunk
  {
    id: 'cyberpunk',
    name: 'Cyberpunk',
    type: 'light',
    colors: {
      primary: '#ff7598',
      secondary: '#75d1f0',
      accent: '#c07eec',
      neutral: '#423f00',
      bg: '#ffee00',
      surface: '#fff447',
      text: '#000000',
      textMuted: '#524b00',
      border: 'rgba(0, 0, 0, 0.25)',
    },
  },
  // 10. Valentine (Selected in user screenshot)
  {
    id: 'valentine',
    name: 'Valentine',
    type: 'light',
    colors: {
      primary: '#e96d7b',
      secondary: '#a991f7',
      accent: '#88dbdd',
      neutral: '#af4670',
      bg: '#fae7f0',
      surface: '#f5d5e5',
      text: '#632c3b',
      textMuted: '#994a61',
      border: 'rgba(233, 109, 123, 0.3)',
    },
  },
  // 11. Halloween
  {
    id: 'halloween',
    name: 'Halloween',
    type: 'dark',
    colors: {
      primary: '#f28c18',
      secondary: '#6d3a9c',
      accent: '#51a800',
      neutral: '#1b1d1d',
      bg: '#212121',
      surface: '#2d2d2d',
      text: '#f6f6f6',
      textMuted: '#a3a3a3',
      border: 'rgba(242, 140, 24, 0.3)',
    },
  },
  // 12. Garden
  {
    id: 'garden',
    name: 'Garden',
    type: 'light',
    colors: {
      primary: '#5c7f67',
      secondary: '#ecf0ea',
      accent: '#fae5e5',
      neutral: '#5d5656',
      bg: '#e9e7e7',
      surface: '#dad6d6',
      text: '#100f0f',
      textMuted: '#52525b',
      border: 'rgba(92, 127, 103, 0.25)',
    },
  },
  // 13. Forest
  {
    id: 'forest',
    name: 'Forest',
    type: 'dark',
    colors: {
      primary: '#1eb854',
      secondary: '#1fd65f',
      accent: '#d99330',
      neutral: '#110e0e',
      bg: '#171212',
      surface: '#241b1b',
      text: '#d7c8c8',
      textMuted: '#a89898',
      border: 'rgba(30, 184, 84, 0.3)',
    },
  },
  // 14. Aqua
  {
    id: 'aqua',
    name: 'Aqua',
    type: 'dark',
    colors: {
      primary: '#09ecf3',
      secondary: '#966fb3',
      accent: '#ffe999',
      neutral: '#3b8ac4',
      bg: '#345da7',
      surface: '#2d5090',
      text: '#ffffff',
      textMuted: '#cbd5e1',
      border: 'rgba(9, 236, 243, 0.3)',
    },
  },
  // 15. Lofi
  {
    id: 'lofi',
    name: 'Lofi',
    type: 'light',
    colors: {
      primary: '#0d0d0d',
      secondary: '#1a1919',
      accent: '#262626',
      neutral: '#000000',
      bg: '#ffffff',
      surface: '#f4f4f5',
      text: '#000000',
      textMuted: '#52525b',
      border: 'rgba(0, 0, 0, 0.15)',
    },
  },
  // 16. Pastel
  {
    id: 'pastel',
    name: 'Pastel',
    type: 'light',
    colors: {
      primary: '#d1c1d7',
      secondary: '#f6cbd1',
      accent: '#b4e9d6',
      neutral: '#70acc7',
      bg: '#ffffff',
      surface: '#faf5ff',
      text: '#4b5563',
      textMuted: '#6b7280',
      border: 'rgba(209, 193, 215, 0.4)',
    },
  },
  // 17. Fantasy
  {
    id: 'fantasy',
    name: 'Fantasy',
    type: 'light',
    colors: {
      primary: '#6e0b75',
      secondary: '#007ebd',
      accent: '#f8860d',
      neutral: '#1f2937',
      bg: '#ffffff',
      surface: '#faf5ff',
      text: '#1f2937',
      textMuted: '#6b7280',
      border: 'rgba(110, 11, 117, 0.2)',
    },
  },
  // 18. Wireframe
  {
    id: 'wireframe',
    name: 'Wireframe',
    type: 'light',
    colors: {
      primary: '#b8b8b8',
      secondary: '#b8b8b8',
      accent: '#b8b8b8',
      neutral: '#ebebeb',
      bg: '#ffffff',
      surface: '#f3f4f6',
      text: '#000000',
      textMuted: '#6b7280',
      border: 'rgba(0, 0, 0, 0.2)',
    },
  },
  // 19. Black
  {
    id: 'black',
    name: 'Black',
    type: 'dark',
    colors: {
      primary: '#373737',
      secondary: '#373737',
      accent: '#373737',
      neutral: '#373737',
      bg: '#000000',
      surface: '#141414',
      text: '#ffffff',
      textMuted: '#a3a3a3',
      border: 'rgba(255, 255, 255, 0.15)',
    },
  },
  // 20. Luxury
  {
    id: 'luxury',
    name: 'Luxury',
    type: 'dark',
    colors: {
      primary: '#ffffff',
      secondary: '#152747',
      accent: '#513448',
      neutral: '#331800',
      bg: '#090a10',
      surface: '#151722',
      text: '#ffffff',
      textMuted: '#94a3b8',
      border: 'rgba(255, 255, 255, 0.15)',
    },
  },
  // 21. Dracula
  {
    id: 'dracula',
    name: 'Dracula',
    type: 'dark',
    colors: {
      primary: '#ff79c6',
      secondary: '#bd93f9',
      accent: '#ffb86c',
      neutral: '#414558',
      bg: '#282a36',
      surface: '#343746',
      text: '#f8f8f2',
      textMuted: '#6272a4',
      border: 'rgba(255, 121, 198, 0.25)',
    },
  },
  // 22. Cmyk
  {
    id: 'cmyk',
    name: 'Cmyk',
    type: 'light',
    colors: {
      primary: '#45aeee',
      secondary: '#e8488a',
      accent: '#fff232',
      neutral: '#1a1a1a',
      bg: '#ffffff',
      surface: '#f0f9ff',
      text: '#18181b',
      textMuted: '#64748b',
      border: 'rgba(69, 174, 238, 0.3)',
    },
  },
  // 23. Autumn
  {
    id: 'autumn',
    name: 'Autumn',
    type: 'light',
    colors: {
      primary: '#8c0327',
      secondary: '#d85251',
      accent: '#d59b6a',
      neutral: '#826a5c',
      bg: '#f1f1f1',
      surface: '#e5e0dc',
      text: '#2c1b18',
      textMuted: '#785b54',
      border: 'rgba(140, 3, 39, 0.25)',
    },
  },
  // 24. Business
  {
    id: 'business',
    name: 'Business',
    type: 'dark',
    colors: {
      primary: '#1c4e80',
      secondary: '#7d90a0',
      accent: '#ea6947',
      neutral: '#23282e',
      bg: '#20252e',
      surface: '#2b323e',
      text: '#ced2d8',
      textMuted: '#8b9bb4',
      border: 'rgba(28, 78, 128, 0.3)',
    },
  },
  // 25. Acid
  {
    id: 'acid',
    name: 'Acid',
    type: 'light',
    colors: {
      primary: '#ff00f4',
      secondary: '#ff7400',
      accent: '#cbfd03',
      neutral: '#191a3f',
      bg: '#fafafa',
      surface: '#fdf2f8',
      text: '#111111',
      textMuted: '#4b5563',
      border: 'rgba(255, 0, 244, 0.3)',
    },
  },
  // 26. Lemonade
  {
    id: 'lemonade',
    name: 'Lemonade',
    type: 'light',
    colors: {
      primary: '#519903',
      secondary: '#e9e92f',
      accent: '#2b90b6',
      neutral: '#2c331c',
      bg: '#fbfcf8',
      surface: '#f7fee7',
      text: '#333924',
      textMuted: '#4d5736',
      border: 'rgba(81, 153, 3, 0.25)',
    },
  },
  // 27. Night
  {
    id: 'night',
    name: 'Night',
    type: 'dark',
    colors: {
      primary: '#38bdf8',
      secondary: '#818cf8',
      accent: '#f471b5',
      neutral: '#1e293b',
      bg: '#0f172a',
      surface: '#1e293b',
      text: '#cbd5e1',
      textMuted: '#64748b',
      border: 'rgba(56, 189, 248, 0.25)',
    },
  },
  // 28. Coffee
  {
    id: 'coffee',
    name: 'Coffee',
    type: 'dark',
    colors: {
      primary: '#db924b',
      secondary: '#263e3f',
      accent: '#10576d',
      neutral: '#120c12',
      bg: '#20161f',
      surface: '#2f1f2e',
      text: '#dc944c',
      textMuted: '#9e6730',
      border: 'rgba(219, 146, 75, 0.25)',
    },
  },
  // 29. Winter
  {
    id: 'winter',
    name: 'Winter',
    type: 'light',
    colors: {
      primary: '#047aff',
      secondary: '#463aa2',
      accent: '#c148ac',
      neutral: '#021431',
      bg: '#ffffff',
      surface: '#eff6ff',
      text: '#394e6a',
      textMuted: '#607289',
      border: 'rgba(4, 122, 255, 0.2)',
    },
  },
  // 30. Dim
  {
    id: 'dim',
    name: 'Dim',
    type: 'dark',
    colors: {
      primary: '#9fe88d',
      secondary: '#f471b5',
      accent: '#00d7c0',
      neutral: '#20252e',
      bg: '#2a303c',
      surface: '#374151',
      text: '#a6adba',
      textMuted: '#6b7280',
      border: 'rgba(159, 232, 141, 0.25)',
    },
  },
  // 31. Nord
  {
    id: 'nord',
    name: 'Nord',
    type: 'light',
    colors: {
      primary: '#5e81ac',
      secondary: '#81a1c1',
      accent: '#88c0d0',
      neutral: '#4c566a',
      bg: '#eceff4',
      surface: '#e5e9f0',
      text: '#2e3440',
      textMuted: '#4c566a',
      border: 'rgba(94, 129, 172, 0.25)',
    },
  },
  // 32. Sunset
  {
    id: 'sunset',
    name: 'Sunset',
    type: 'dark',
    colors: {
      primary: '#ff865b',
      secondary: '#fd6f96',
      accent: '#ffbe6f',
      neutral: '#202a36',
      bg: '#121c24',
      surface: '#1e2d3b',
      text: '#9fb9d0',
      textMuted: '#64748b',
      border: 'rgba(255, 134, 91, 0.25)',
    },
  },
  // 33. Abyss
  {
    id: 'abyss',
    name: 'Abyss',
    type: 'dark',
    colors: {
      primary: '#0099ff',
      secondary: '#400080',
      accent: '#00cc99',
      neutral: '#001a33',
      bg: '#000c18',
      surface: '#0b1a2b',
      text: '#708090',
      textMuted: '#4b5563',
      border: 'rgba(0, 153, 255, 0.25)',
    },
  },
  // 34. Silk
  {
    id: 'silk',
    name: 'Silk',
    type: 'light',
    colors: {
      primary: '#8b6d4b',
      secondary: '#d4b483',
      accent: '#c17c74',
      neutral: '#2c2824',
      bg: '#f5f2eb',
      surface: '#ece6d8',
      text: '#38342f',
      textMuted: '#6b6359',
      border: 'rgba(139, 109, 75, 0.2)',
    },
  },
  // 35. Tokyo
  {
    id: 'tokyo',
    name: 'Tokyo',
    type: 'dark',
    colors: {
      primary: '#7aa2f7',
      secondary: '#bb9af7',
      accent: '#7dcfff',
      neutral: '#16161e',
      bg: '#1a1b26',
      surface: '#24283b',
      text: '#a9b1d6',
      textMuted: '#565f89',
      border: 'rgba(122, 162, 247, 0.25)',
    },
  },
];

