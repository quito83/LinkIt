import type { CosmeticItem, Language, MaterialType } from '@/types/game';

/**
 * ============================================================================
 * CONFIGURACIÓN CENTRAL DE BALANCE DE LINKIT
 * ============================================================================
 * Todos los parámetros de economía, tiempos de vida, probabilidades de spawn,
 * recompensas, penalidades y cosméticos están centralizados aquí para poder
 * ajustarlos fácilmente sin tocar la lógica del juego.
 *
 * IMPORTANTE: Si cambiás estos valores en producción con Supabase activo,
 * recordá sincronizar la fila `id = 1` de la tabla `public.game_config`
 * (ver `supabase/migrations/001_initial_schema.sql`).
 */

export interface MaterialBalanceRule {
  /** Duración máxima del eslabón (en horas) cada vez que nace o se pasa */
  durationHours: number;
  /** Peso relativo para la selección aleatoria ponderada al nacer (spawn) */
  spawnWeight: number;
}

export interface GameBalanceConfig {
  /** Monedas iniciales otorgadas a cada jugador nuevo */
  initialCoins: number;

  /** Reglas de puntuación por pases, expiraciones y aplausos (cheers) */
  points: {
    /** Puntos al pasar un eslabón a un contacto/amigo que nunca lo tuvo en la cadena */
    passContactNew: number;
    /** Puntos al pasar un eslabón a un jugador random global nuevo en la cadena */
    passRandomNew: number;
    /** Puntos al pasar a alguien que ya participó anteriormente en esa cadena */
    passRepeat: number;
    /** Penalidad para el portador actual si el reloj llega a 0 sin Boomerang */
    expireHolderPenalty: number;
    /** Penalidad por "mal pase" para quien envió el eslabón al portador que lo dejó morir */
    expirePreviousHolderPenalty: number;
    /** Puntos ganados al alentar (cheer) una cadena activa (máximo 1 vez por día/cadena) */
    cheerChain: number;
  };

  /** Reglas de monedas virtuales ganadas al pasar eslabones */
  coins: {
    /** Monedas ganadas al pasar a un contacto nuevo en la cadena */
    passContactNew: number;
    /** Monedas ganadas al pasar a un jugador random nuevo en la cadena */
    passRandomNew: number;
    /** Monedas ganadas en un pase repetido */
    passRepeat: number;
  };

  /** Configuración de materiales (tiempo de vida base y probabilidad de spawn) */
  materials: Record<MaterialType, MaterialBalanceRule>;

  /** Reglas del generador periódico de nuevos eslabones (spawn) */
  spawn: {
    /** Cada cuántos minutos se genera un nuevo eslabón automático */
    intervalMinutes: number;
    /** Cantidad máxima de eslabones que un jugador puede acumular en mano por spawn */
    maxHeldFromSpawn: number;
  };

  /** Reglas de mejoras tácticas (add-ons) que consumen monedas antes de pasar */
  addons: {
    /** Horas extra añadidas al contador actual del eslabón con Extensión de Vida */
    lifeExtensionHours: number;
    /** Costo en monedas de activar Extensión de Vida */
    lifeExtensionCostCoins: number;
    /** Costo en monedas de activar el escudo Resurrección (Boomerang) */
    boomerangCostCoins: number;
    /** Horas de vida con las que regresa el eslabón al emisor si activa Boomerang */
    boomerangReturnHours: number;
  };

  /**
   * Porcentaje restante del reloj bajo el cual el eslabón entra en estado urgente
   * (ej: 0.2 = 20% del tiempo total). Activa vibración visual y alertas color terracota.
   */
  lowTimeThresholdRatio: number;

  /** Horas mínimas de espera (cooldown) entre toques ("Nudge") al mismo amigo */
  nudgeCooldownHours: number;

  /**
   * Interruptor de compras con dinero real (IAP / Stripe).
   * En el MVP permanece en `false` (solo economía interna con monedas ganadas jugando).
   */
  realMoneyPurchasesEnabled: boolean;
}

export interface GameConfigOverrides {
  initialCoins?: number;
  points?: Partial<GameBalanceConfig['points']>;
  coins?: Partial<GameBalanceConfig['coins']>;
  materials?: Partial<Record<MaterialType, Partial<MaterialBalanceRule>>>;
  spawn?: Partial<GameBalanceConfig['spawn']>;
  addons?: Partial<GameBalanceConfig['addons']>;
  lowTimeThresholdRatio?: number;
  nudgeCooldownHours?: number;
  realMoneyPurchasesEnabled?: boolean;
}

/**
 * Valores por defecto del balance de LinkIt según el GDD.
 */
export const DEFAULT_GAME_CONFIG: GameBalanceConfig = {
  // Cada jugador arranca con 50 monedas para probar Extensión de Vida o Boomerang
  initialCoins: 50,

  // Puntos positivos por mantener la cadena viva y negativos si el eslabón muere
  points: {
    passContactNew: 5,
    passRandomNew: 2,
    passRepeat: 1,
    expireHolderPenalty: -5,
    expirePreviousHolderPenalty: -2,
    cheerChain: 1,
  },

  // Monedas otorgadas por cada pase exitoso
  coins: {
    passContactNew: 5,
    passRandomNew: 3,
    passRepeat: 1,
  },

  // Rareza y duración por material (suma de pesos = 100 para lectura intuitiva)
  materials: {
    wood: { durationHours: 1, spawnWeight: 40 },
    iron: { durationHours: 4, spawnWeight: 30 },
    platinum: { durationHours: 6, spawnWeight: 15 },
    gold: { durationHours: 12, spawnWeight: 10 },
    diamond: { durationHours: 24, spawnWeight: 5 },
  },

  // Spawn cada 60 minutos con tope de 5 eslabones en mano para evitar acumulación infinita
  spawn: {
    intervalMinutes: 60,
    maxHeldFromSpawn: 5,
  },

  // Add-ons tácticos
  addons: {
    lifeExtensionHours: 2,
    lifeExtensionCostCoins: 10,
    boomerangCostCoins: 25,
    boomerangReturnHours: 1,
  },

  // Debajo del 20% del tiempo total se dispara el estado de urgencia
  lowTimeThresholdRatio: 0.2,

  // Máximo 1 nudge cada 4 horas por amistad
  nudgeCooldownHours: 4,

  // Desactivado en MVP
  realMoneyPurchasesEnabled: false,
};

/**
 * Devuelve la configuración activa de balance del juego.
 * Permite inyectar overrides puntuales (por ejemplo, leídos desde `game_config` en Supabase
 * o durante pruebas automatizadas) sin mutar `DEFAULT_GAME_CONFIG`.
 */
export function getGameConfig(overrides?: GameConfigOverrides): GameBalanceConfig {
  if (!overrides) {
    return DEFAULT_GAME_CONFIG;
  }

  return {
    initialCoins: overrides.initialCoins ?? DEFAULT_GAME_CONFIG.initialCoins,
    points: {
      ...DEFAULT_GAME_CONFIG.points,
      ...overrides.points,
    },
    coins: {
      ...DEFAULT_GAME_CONFIG.coins,
      ...overrides.coins,
    },
    materials: {
      wood: { ...DEFAULT_GAME_CONFIG.materials.wood, ...overrides.materials?.wood },
      iron: { ...DEFAULT_GAME_CONFIG.materials.iron, ...overrides.materials?.iron },
      platinum: {
        ...DEFAULT_GAME_CONFIG.materials.platinum,
        ...overrides.materials?.platinum,
      },
      gold: { ...DEFAULT_GAME_CONFIG.materials.gold, ...overrides.materials?.gold },
      diamond: {
        ...DEFAULT_GAME_CONFIG.materials.diamond,
        ...overrides.materials?.diamond,
      },
    },
    spawn: {
      ...DEFAULT_GAME_CONFIG.spawn,
      ...overrides.spawn,
    },
    addons: {
      ...DEFAULT_GAME_CONFIG.addons,
      ...overrides.addons,
    },
    lowTimeThresholdRatio:
      overrides.lowTimeThresholdRatio ?? DEFAULT_GAME_CONFIG.lowTimeThresholdRatio,
    nudgeCooldownHours:
      overrides.nudgeCooldownHours ?? DEFAULT_GAME_CONFIG.nudgeCooldownHours,
    realMoneyPurchasesEnabled:
      overrides.realMoneyPurchasesEnabled ??
      DEFAULT_GAME_CONFIG.realMoneyPurchasesEnabled,
  };
}

/**
 * Metadatos visuales de cada material (nombre bilingüe, ruta del sprite y colores pastel).
 */
export interface MaterialVisualMeta {
  id: MaterialType;
  label: Record<Language, string>;
  rarityLabel: Record<Language, string>;
  assetUrl: string;
  badgeBgClass: string;
  badgeTextClass: string;
  accentHex: string;
}

export const MATERIAL_METADATA: Record<MaterialType, MaterialVisualMeta> = {
  wood: {
    id: 'wood',
    label: { es: 'Madera', en: 'Wood' },
    rarityLabel: { es: 'Muy común • Frenético', en: 'Common • Fast' },
    assetUrl: '/assets/links/wood.png',
    badgeBgClass: 'bg-warm-sand',
    badgeTextClass: 'text-ink',
    accentHex: '#C68B59',
  },
  iron: {
    id: 'iron',
    label: { es: 'Hierro', en: 'Iron' },
    rarityLabel: { es: 'Común • Rápido', en: 'Uncommon • Brisk' },
    assetUrl: '/assets/links/iron.png',
    badgeBgClass: 'bg-surface-subtle',
    badgeTextClass: 'text-ink',
    accentHex: '#8D99AE',
  },
  platinum: {
    id: 'platinum',
    label: { es: 'Platino', en: 'Platinum' },
    rarityLabel: { es: 'Poco común • Estándar', en: 'Rare • Steady' },
    assetUrl: '/assets/links/platinum.png',
    badgeBgClass: 'bg-mint-pastel',
    badgeTextClass: 'text-ink',
    accentHex: '#A8DADC',
  },
  gold: {
    id: 'gold',
    label: { es: 'Oro', en: 'Gold' },
    rarityLabel: { es: 'Raro • Seguro', en: 'Epic • Safe' },
    assetUrl: '/assets/links/gold.png',
    badgeBgClass: 'bg-yellow-tint',
    badgeTextClass: 'text-ink',
    accentHex: '#FFD166',
  },
  diamond: {
    id: 'diamond',
    label: { es: 'Diamante', en: 'Diamond' },
    rarityLabel: { es: 'Épico • Viaje largo', en: 'Legendary • Long Haul' },
    assetUrl: '/assets/links/diamond.png',
    badgeBgClass: 'bg-ocean-blue',
    badgeTextClass: 'text-ink',
    accentHex: '#6EC1FF',
  },
};

/**
 * Skins desbloqueables para la apariencia del eslabón en la bandeja y detalles.
 * `sky_crystal` viene desbloqueado por defecto (0 monedas).
 */
export const LINK_SKINS: CosmeticItem[] = [
  {
    id: 'sky_crystal',
    type: 'link_skin',
    name: 'Sky Crystal',
    label: { es: 'Cristal Celeste', en: 'Sky Crystal' },
    description: {
      es: 'Cristal celeste brillante de inicio.',
      en: 'Sparkling pastel sky-blue crystal starter skin.',
    },
    costCoins: 0,
    assetUrl: '/assets/links/sky_crystal.png',
    unlockedByDefault: true,
  },
  {
    id: 'rustic_oak',
    type: 'link_skin',
    name: 'Rustic Oak',
    label: { es: 'Roble Rústico', en: 'Rustic Oak' },
    description: {
      es: 'Madera artesanal cálida con remaches dorados.',
      en: 'Handcrafted warm oak with brass pin accents.',
    },
    costCoins: 30,
    assetUrl: '/assets/links/rustic_oak.png',
    unlockedByDefault: false,
  },
  {
    id: 'sunset_coral',
    type: 'link_skin',
    name: 'Sunset Coral',
    label: { es: 'Coral Atardecer', en: 'Sunset Coral' },
    description: {
      es: 'Cerámica esmaltada en tonos coral y durazno.',
      en: 'Warm coral and peach glossy ceramic link.',
    },
    costCoins: 45,
    assetUrl: '/assets/links/sunset_coral.png',
    unlockedByDefault: false,
  },
  {
    id: 'royal_mint',
    type: 'link_skin',
    name: 'Royal Mint',
    label: { es: 'Menta Real', en: 'Royal Mint' },
    description: {
      es: 'Vidrio jade translúcido con detalles dorados.',
      en: 'Translucent mint jade-glass link with gold trim.',
    },
    costCoins: 60,
    assetUrl: '/assets/links/royal_mint.png',
    unlockedByDefault: false,
  },
];

/**
 * Colores e hilos animados desbloqueables para las rutas en el mapa global.
 * `classic_coral` viene desbloqueado por defecto (0 monedas).
 */
export const THREAD_COLORS: CosmeticItem[] = [
  {
    id: 'classic_coral',
    type: 'thread_color',
    name: 'Classic Coral',
    label: { es: 'Coral Clásico', en: 'Classic Coral' },
    description: {
      es: 'El hilo coral pastel emblemático de LinkIt.',
      en: 'LinkIt signature soft coral route thread.',
    },
    costCoins: 0,
    colorValue: '#FF7E67',
    unlockedByDefault: true,
  },
  {
    id: 'mint_breeze',
    type: 'thread_color',
    name: 'Mint Breeze',
    label: { es: 'Brisa Menta', en: 'Mint Breeze' },
    description: {
      es: 'Estela verde menta fresca para tus rutas.',
      en: 'Fresh pastel mint trail across the globe.',
    },
    costCoins: 25,
    colorValue: '#68C3A3',
    unlockedByDefault: false,
  },
  {
    id: 'golden_trail',
    type: 'thread_color',
    name: 'Golden Trail',
    label: { es: 'Estela Dorada', en: 'Golden Trail' },
    description: {
      es: 'Hilo amarillo manteca brillante de campeón.',
      en: 'Luminous butter-gold thread for top travelers.',
    },
    costCoins: 40,
    colorValue: '#FFD166',
    unlockedByDefault: false,
  },
  {
    id: 'rainbow_spark',
    type: 'thread_color',
    name: 'Rainbow Spark',
    label: { es: 'Chispa Arcoíris', en: 'Rainbow Spark' },
    description: {
      es: 'Degradado multicolor pastel que ilumina el mapa.',
      en: 'Multi-stop pastel rainbow gradient trail.',
    },
    costCoins: 75,
    colorValue: 'linear-gradient(90deg, #FF7E67 0%, #FFD166 50%, #68C3A3 100%)',
    gradientStops: ['#FF7E67', '#FFD166', '#68C3A3', '#BCE0FD'],
    unlockedByDefault: false,
  },
];

export const ALL_COSMETICS: CosmeticItem[] = [...LINK_SKINS, ...THREAD_COLORS];

export const DEFAULT_LINK_SKIN_ID = 'sky_crystal';
export const DEFAULT_THREAD_COLOR_ID = 'classic_coral';

export function getCosmeticById(id: string): CosmeticItem | undefined {
  return ALL_COSMETICS.find((item) => item.id === id);
}
