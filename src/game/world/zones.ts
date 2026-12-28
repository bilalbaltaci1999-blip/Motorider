export type WorldZoneId =
  | 'test_circuit'
  | 'city_center'
  | 'neighborhoods'
  | 'highway'
  | 'mountain_pass'
  | 'gas_stations'
  | 'dealerships'
  | 'garages'
  | 'race_arenas'
  | 'traffic_layer'
  | 'missions_layer';

export type WorldZoneStatus = 'loaded' | 'planned';

export interface WorldZoneDefinition {
  id: WorldZoneId;
  nameTr: string;
  status: WorldZoneStatus;
  /** Approximate world anchor center for future distance-based chunk streaming. */
  centerX: number;
  centerZ: number;
  loadRadiusMeters: number;
  descriptionTr: string;
}

/**
 * Registry of playable and planned open-world regions.
 * In V1.0 only `test_circuit` is built into GPU memory so mobile devices stay fast.
 * Future updates can stream additional THREE.Group chunks lazily using these anchors.
 */
export const WORLD_ZONE_REGISTRY: readonly WorldZoneDefinition[] = [
  {
    id: 'test_circuit',
    nameTr: 'Test Sürüşü Pisti ve Skidpad',
    status: 'loaded',
    centerX: 0,
    centerZ: 0,
    loadRadiusMeters: 280,
    descriptionTr: 'Aktif kapalı asfalt pist, kayma alanı ve eğitim binaları.',
  },
  {
    id: 'city_center',
    nameTr: 'Şehir Merkezi',
    status: 'planned',
    centerX: 600,
    centerZ: -450,
    loadRadiusMeters: 420,
    descriptionTr: 'Geniş caddeler, yüksek binalar ve kavşaklar (sonraki sürüm).',
  },
  {
    id: 'neighborhoods',
    nameTr: 'Mahalleler',
    status: 'planned',
    centerX: 480,
    centerZ: 280,
    loadRadiusMeters: 360,
    descriptionTr: 'Konut sokakları ve park çevre yolları.',
  },
  {
    id: 'highway',
    nameTr: 'Otoyol Ağı',
    status: 'planned',
    centerX: -620,
    centerZ: -380,
    loadRadiusMeters: 520,
    descriptionTr: 'Yüksek hızlı çok şeritli bağlantı otoyolu.',
  },
  {
    id: 'mountain_pass',
    nameTr: 'Dağ ve Viraj Yolları',
    status: 'planned',
    centerX: -540,
    centerZ: 460,
    loadRadiusMeters: 480,
    descriptionTr: 'Teknik virajlar ve panoramik tırmanış etapları.',
  },
  {
    id: 'gas_stations',
    nameTr: 'Benzin İstasyonları',
    status: 'planned',
    centerX: 80,
    centerZ: -42,
    loadRadiusMeters: 160,
    descriptionTr: 'Yakıt dolumu ve dinlenme noktaları (test alanı prototipi hazır).',
  },
  {
    id: 'dealerships',
    nameTr: 'Motor Bayileri',
    status: 'planned',
    centerX: 420,
    centerZ: -260,
    loadRadiusMeters: 200,
    descriptionTr: 'Yeni motosiklet inceleme ve satın alma alanları.',
  },
  {
    id: 'garages',
    nameTr: 'Garaj ve Modifiye Atölyeleri',
    status: 'planned',
    centerX: 92,
    centerZ: -38,
    loadRadiusMeters: 160,
    descriptionTr: 'Motosiklet özelleştirme ve bakım noktaları.',
  },
  {
    id: 'race_arenas',
    nameTr: 'Yarış Etapları',
    status: 'planned',
    centerX: -120,
    centerZ: -110,
    loadRadiusMeters: 260,
    descriptionTr: 'Zaman karşı ve tur yarışları.',
  },
  {
    id: 'traffic_layer',
    nameTr: 'Trafik Sistemi',
    status: 'planned',
    centerX: 0,
    centerZ: 0,
    loadRadiusMeters: 300,
    descriptionTr: 'Yapay zeka destekli sivil araç trafiği katmanı.',
  },
  {
    id: 'missions_layer',
    nameTr: 'Görev ve Etkinlikler',
    status: 'planned',
    centerX: 0,
    centerZ: 0,
    loadRadiusMeters: 300,
    descriptionTr: 'Hız kapıları, teslimat ve serbest sürüş görevleri.',
  },
];

export interface ZoneChunkController {
  getLoadedZones(): WorldZoneDefinition[];
  getPlannedZones(): WorldZoneDefinition[];
  getZonesNear(x: number, z: number): WorldZoneDefinition[];
}

export class WorldZoneManager implements ZoneChunkController {
  public getLoadedZones(): WorldZoneDefinition[] {
    return WORLD_ZONE_REGISTRY.filter((z) => z.status === 'loaded');
  }

  public getPlannedZones(): WorldZoneDefinition[] {
    return WORLD_ZONE_REGISTRY.filter((z) => z.status === 'planned');
  }

  public getZonesNear(x: number, z: number): WorldZoneDefinition[] {
    return WORLD_ZONE_REGISTRY.filter((zone) => {
      const dist = Math.hypot(x - zone.centerX, z - zone.centerZ);
      return dist <= zone.loadRadiusMeters;
    });
  }
}
