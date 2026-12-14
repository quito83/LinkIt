import { describe, expect, it } from 'vitest';
import { getGameConfig } from '@/config/gameConfig';
import {
  buildSeedUsers,
  createDemoRepository,
  DEMO_CURRENT_USER_ID,
  getCanonicalChainByCode,
  pickWeightedMaterial,
} from '@/lib/data';
import { countryFlagEmoji, countryName, haversineKm } from '@/lib/geo';

const HOUR_MS = 3600_000;
const MINUTE_MS = 60_000;

describe('Geo & Geography utilities', () => {
  it('computes Haversine distance accurately', () => {
    expect(haversineKm(37.7749, -122.4194, 37.7749, -122.4194)).toBe(0);

    // San Francisco -> Tokyo (~8270-8285 km)
    const sfToTokyo = haversineKm(37.7749, -122.4194, 35.6762, 139.6503);
    expect(sfToTokyo).toBeGreaterThan(8250);
    expect(sfToTokyo).toBeLessThan(8310);

    // Buenos Aires -> Madrid (~10040-10060 km)
    const baToMadrid = haversineKm(-34.6037, -58.3816, 40.4168, -3.7038);
    expect(baToMadrid).toBeGreaterThan(10020);
    expect(baToMadrid).toBeLessThan(10080);
  });

  it('converts country codes into flag emojis and localized names', () => {
    expect(countryFlagEmoji('US')).toBe('🇺🇸');
    expect(countryFlagEmoji('AR')).toBe('🇦🇷');
    expect(countryFlagEmoji('GB')).toBe('🇬🇧');
    expect(countryFlagEmoji('UK')).toBe('🇬🇧');
    expect(countryFlagEmoji('XX')).toBe('🌍');

    expect(countryName('ES', 'es')).toBe('España');
    expect(countryName('ES', 'en')).toBe('Spain');
  });
});

describe('Weighted Material Selection & Config Overrides', () => {
  it('respects weighted material distribution (40/30/15/10/5)', () => {
    const cfg = getGameConfig();
    const counts: Record<string, number> = {
      wood: 0,
      iron: 0,
      platinum: 0,
      gold: 0,
      diamond: 0,
    };

    const samples = 1000;
    for (let i = 0; i < samples; i += 1) {
      const picked = pickWeightedMaterial(cfg, () => (i + 0.5) / samples);
      counts[picked.material] += 1;
    }

    expect(counts.wood).toBe(400);
    expect(counts.iron).toBe(300);
    expect(counts.platinum).toBe(150);
    expect(counts.gold).toBe(100);
    expect(counts.diamond).toBe(50);
  });

  it('honors custom GameConfigOverrides in createDemoRepository', async () => {
    const now = Date.UTC(2026, 11, 11, 12, 0, 0);
    const repo = createDemoRepository(
      {
        points: { passContactNew: 12, cheerChain: 4 },
        coins: { passContactNew: 9 },
        addons: { lifeExtensionCostCoins: 3, lifeExtensionHours: 5 },
      },
      { nowFn: () => now, disableStorage: true },
    );

    const held = await repo.getHeldLinks();
    const link8492 = held.find((l) => l.shortCode === 'LNK-8492')!;
    const beforeUser = (await repo.getCurrentUser())!;
    const extended = await repo.applyLifeExtension(link8492.id);
    const afterExtendUser = (await repo.getCurrentUser())!;

    expect(afterExtendUser.coins).toBe(beforeUser.coins - 3);
    expect(extended.bonusHours).toBe(5);

    // Pass to Lucas (new holder) using overridden +12 pts / +9 coins
    const lucasId = '11111111-1111-4111-8111-111111111105';
    const passRes = await repo.passLinkToFriend(link8492.id, lucasId);
    expect(passRes.pointsAwarded).toBe(12);
    expect(passRes.coinsAwarded).toBe(9);
  });
});

describe('Core LinkIt Game Engine Rules (DemoRepository)', () => {
  it('exposes canonical seeded chains including #LNK-8492 and urgent #LNK-3041', async () => {
    const now = Date.UTC(2026, 11, 11, 12, 0, 0);
    const repo = createDemoRepository(undefined, { nowFn: () => now, disableStorage: true });

    const held = await repo.getHeldLinks();
    const link8492 = held.find((l) => l.shortCode === 'LNK-8492');
    const link3041 = held.find((l) => l.shortCode === 'LNK-3041');

    expect(link8492).toBeDefined();
    expect(link8492?.material).toBe('diamond');
    expect(link8492?.uniqueHoldersCount).toBe(14);
    expect(link8492?.uniqueCountriesCount).toBe(4);
    expect(link8492?.totalDistanceKm).toBe(14200);

    expect(link3041).toBeDefined();
    expect(link3041?.material).toBe('wood');
    const remainingRatio =
      (Date.parse(link3041!.expiresAt) - now) / (link3041!.durationHours * HOUR_MS);
    expect(remainingRatio).toBeLessThan(getGameConfig().lowTimeThresholdRatio);

    const canonical = getCanonicalChainByCode('#lnk-8492', now);
    expect(canonical?.link.shortCode).toBe('LNK-8492');
    expect(canonical?.passes.length).toBeGreaterThanOrEqual(4);
  });

  it('awards +5/+5 for new contact pass, +2/+3 for random new, and +1/+1 without unique increment on repeat pass', async () => {
    let now = Date.UTC(2026, 11, 11, 12, 0, 0);
    const repo = createDemoRepository(undefined, {
      nowFn: () => now,
      randomFn: () => 0.1,
      disableStorage: true,
    });
    const cfg = getGameConfig();

    const startUser = (await repo.getCurrentUser())!;
    const held = await repo.getHeldLinks();
    const link8492 = held.find((l) => l.shortCode === 'LNK-8492')!;
    const initialUniqueHolders = link8492.uniqueHoldersCount;
    const initialCountries = link8492.uniqueCountriesCount;

    // 1. Pass to new contact (@lucas_br in Brazil) -> +5 pts / +5 coins
    const lucasId = '11111111-1111-4111-8111-111111111105';
    const contactResult = await repo.passLinkToFriend(link8492.id, lucasId);

    expect(contactResult.passType).toBe('contact');
    expect(contactResult.pointsAwarded).toBe(cfg.points.passContactNew);
    expect(contactResult.coinsAwarded).toBe(cfg.coins.passContactNew);
    expect(contactResult.isNewHolderInChain).toBe(true);
    expect(contactResult.isNewCountryInChain).toBe(true);
    expect(contactResult.link.uniqueHoldersCount).toBe(initialUniqueHolders + 1);
    expect(contactResult.link.uniqueCountriesCount).toBe(initialCountries + 1);
    expect(contactResult.distanceKm).toBeGreaterThan(9000);

    const userAfterContact = (await repo.getCurrentUser())!;
    expect(userAfterContact.points).toBe(startUser.points + cfg.points.passContactNew);
    expect(userAfterContact.coins).toBe(startUser.coins + cfg.coins.passContactNew);

    // 2. Test repeat pass on #LNK-3041 back to @mateo_es (who created/passed #LNK-3041) -> +1/+1, no unique increment
    const link3041 = held.find((l) => l.shortCode === 'LNK-3041')!;
    const mateoId = '11111111-1111-4111-8111-111111111103';
    const repeatResult = await repo.passLinkToFriend(link3041.id, mateoId);

    expect(repeatResult.passType).toBe('repeat');
    expect(repeatResult.pointsAwarded).toBe(cfg.points.passRepeat);
    expect(repeatResult.coinsAwarded).toBe(cfg.coins.passRepeat);
    expect(repeatResult.isNewHolderInChain).toBe(false);
    expect(repeatResult.link.uniqueHoldersCount).toBe(link3041.uniqueHoldersCount);

    // 3. Spawn a fresh link and pass to Global Random -> +2 pts / +3 coins
    now += 61 * MINUTE_MS;
    const spawned = await repo.triggerHourlySpawn();
    expect(spawned).not.toBeNull();

    const userBeforeRandom = (await repo.getCurrentUser())!;
    const randomResult = await repo.passLinkToRandom(spawned!.id);

    expect(randomResult.passType).toBe('random');
    expect(randomResult.pointsAwarded).toBe(cfg.points.passRandomNew);
    expect(randomResult.coinsAwarded).toBe(cfg.coins.passRandomNew);
    expect(randomResult.isNewHolderInChain).toBe(true);

    const userAfterRandom = (await repo.getCurrentUser())!;
    expect(userAfterRandom.points).toBe(userBeforeRandom.points + cfg.points.passRandomNew);
    expect(userAfterRandom.coins).toBe(userBeforeRandom.coins + cfg.coins.passRandomNew);
  });

  it('applies -5 holder and -2 previous holder penalty when a link expires without Boomerang', async () => {
    let now = Date.UTC(2026, 11, 11, 12, 0, 0);
    const repo = createDemoRepository(undefined, { nowFn: () => now, disableStorage: true });
    const cfg = getGameConfig();

    const alexBefore = (await repo.getCurrentUser())!;
    const mateoBefore = (await repo.searchUsers('mateo_es'))[0];

    // Advance 10 minutes so wood link #LNK-3041 (8m left, held by Alex, prev holder Mateo) expires
    now += 10 * MINUTE_MS;
    const summary = await repo.processExpirations();

    expect(summary.expiredCount).toBe(1);
    expect(summary.boomerangedCount).toBe(0);

    const detail = await repo.getChainDetail('LNK-3041');
    expect(detail?.link.status).toBe('dead');

    const alexAfter = (await repo.getCurrentUser())!;
    const mateoAfter = (await repo.searchUsers('mateo_es'))[0];

    expect(alexAfter.points).toBe(alexBefore.points + cfg.points.expireHolderPenalty);
    expect(mateoAfter.points).toBe(mateoBefore.points + cfg.points.expirePreviousHolderPenalty);
  });

  it('bounces link back to previous holder with +1h and zero penalty when Boomerang Shield is active', async () => {
    let now = Date.UTC(2026, 11, 11, 12, 0, 0);
    const repo = createDemoRepository(undefined, { nowFn: () => now, disableStorage: true });
    const cfg = getGameConfig();

    const held = await repo.getHeldLinks();
    const link3041 = held.find((l) => l.shortCode === 'LNK-3041')!;

    // Alex activates Boomerang (-25 coins) on 1h wood link #LNK-3041 and passes to Lucas
    const coinsBefore = (await repo.getCurrentUser())!.coins;
    const shielded = await repo.applyBoomerangShield(link3041.id);
    expect(shielded.hasBoomerang).toBe(true);
    expect((await repo.getCurrentUser())!.coins).toBe(coinsBefore - cfg.addons.boomerangCostCoins);

    const lucasId = '11111111-1111-4111-8111-111111111105';
    await repo.passLinkToFriend(link3041.id, lucasId);

    const alexPointsBeforeExpire = (await repo.getCurrentUser())!.points;
    const lucasPointsBeforeExpire = (await repo.searchUsers('lucas_br'))[0].points;

    // Advance 61 minutes past Wood 1h duration so Lucas lets #LNK-3041 expire (no other link expires yet)
    now += 61 * MINUTE_MS;
    const summary = await repo.processExpirations();

    expect(summary.boomerangedCount).toBe(1);
    expect(summary.expiredCount).toBe(0);

    const detail = await repo.getChainDetail('LNK-3041');
    expect(detail?.link.status).toBe('active');
    expect(detail?.link.hasBoomerang).toBe(false);
    expect(detail?.link.currentHolderId).toBe(DEMO_CURRENT_USER_ID);
    expect(Date.parse(detail!.link.expiresAt)).toBe(now + cfg.addons.boomerangReturnHours * HOUR_MS);
    expect(detail?.passes[detail.passes.length - 1].passType).toBe('boomerang_return');

    // No penalties applied to Alex or Lucas
    expect((await repo.getCurrentUser())!.points).toBe(alexPointsBeforeExpire);
    expect((await repo.searchUsers('lucas_br'))[0].points).toBe(lucasPointsBeforeExpire);
  });

  it('adds +2h immediately AND carries +2h bonus onto the next pass for Life Extension', async () => {
    const now = Date.UTC(2026, 11, 11, 12, 0, 0);
    const repo = createDemoRepository(undefined, { nowFn: () => now, disableStorage: true });
    const cfg = getGameConfig();

    const held = await repo.getHeldLinks();
    const link3041 = held.find((l) => l.shortCode === 'LNK-3041')!;
    const originalExpiresMs = Date.parse(link3041.expiresAt);
    const coinsBefore = (await repo.getCurrentUser())!.coins;

    const extended = await repo.applyLifeExtension(link3041.id);
    expect((await repo.getCurrentUser())!.coins).toBe(
      coinsBefore - cfg.addons.lifeExtensionCostCoins,
    );
    expect(Date.parse(extended.expiresAt)).toBe(
      originalExpiresMs + cfg.addons.lifeExtensionHours * HOUR_MS,
    );
    expect(extended.bonusHours).toBe(cfg.addons.lifeExtensionHours);

    // Passing after extension grants durationHours + bonusHours and clears bonusHours
    const lucasId = '11111111-1111-4111-8111-111111111105';
    const passRes = await repo.passLinkToFriend(link3041.id, lucasId);
    const expectedMs =
      now + (link3041.durationHours + cfg.addons.lifeExtensionHours) * HOUR_MS;
    expect(Date.parse(passRes.link.expiresAt)).toBe(expectedMs);
    expect(passRes.link.bonusHours).toBe(0);
  });

  it('enforces spawn interval cooldown and maxHeldFromSpawn = 5 cap', async () => {
    let now = Date.UTC(2026, 11, 11, 12, 0, 0);
    const repo = createDemoRepository(undefined, {
      nowFn: () => now,
      randomFn: () => 0.98, // Spawns 24h Diamond links so none expire during multi-hour spawn loop
      disableStorage: true,
    });
    const cfg = getGameConfig();

    // Seed has lastSpawn 26m ago -> cooldown active at t=0
    expect(await repo.triggerHourlySpawn()).toBeNull();

    // Keep #LNK-3041 alive for >4h using +2h life extension twice (4h8m total)
    const link3041 = (await repo.getHeldLinks()).find((l) => l.shortCode === 'LNK-3041')!;
    await repo.applyLifeExtension(link3041.id);
    await repo.applyLifeExtension(link3041.id);

    for (let i = 0; i < 3; i += 1) {
      now += (cfg.spawn.intervalMinutes + 1) * MINUTE_MS;
      const spawned = await repo.triggerHourlySpawn();
      expect(spawned).not.toBeNull();
    }

    const heldAtCap = await repo.getHeldLinks();
    expect(heldAtCap.length).toBe(cfg.spawn.maxHeldFromSpawn);

    // 6th spawn must be blocked by maxHeldFromSpawn = 5
    now += (cfg.spawn.intervalMinutes + 1) * MINUTE_MS;
    expect(await repo.triggerHourlySpawn()).toBeNull();

    // After passing 1 link, Alex drops to 4 held and can spawn again
    const lucasId = '11111111-1111-4111-8111-111111111105';
    await repo.passLinkToFriend(heldAtCap[0].id, lucasId);
    const spawnedAfterFreeingSlot = await repo.triggerHourlySpawn();
    expect(spawnedAfterFreeingSlot).not.toBeNull();
  });

  it('enforces daily cheer limit (1 per chain per UTC day) and grants +1 pt', async () => {
    let now = Date.UTC(2026, 11, 11, 12, 0, 0);
    const repo = createDemoRepository(undefined, { nowFn: () => now, disableStorage: true });
    const cfg = getGameConfig();

    const detailBefore = await repo.getChainDetail('LNK-8492');
    const userBefore = (await repo.getCurrentUser())!;

    const cheerRes = await repo.cheerChain(detailBefore!.link.id);
    expect(cheerRes.pointsAwarded).toBe(cfg.points.cheerChain);
    expect(cheerRes.cheersCount).toBe(detailBefore!.link.cheersCount + 1);
    expect((await repo.getCurrentUser())!.points).toBe(
      userBefore.points + cfg.points.cheerChain,
    );

    // Second cheer same day fails
    await expect(repo.cheerChain(detailBefore!.link.id)).rejects.toThrow(/already cheered/i);

    // Next UTC day succeeds
    now += 24 * HOUR_MS;
    const cheerNextDay = await repo.cheerChain(detailBefore!.link.id);
    expect(cheerNextDay.cheersCount).toBe(detailBefore!.link.cheersCount + 2);
  });

  it('returns distinct, accurate World, My Country, and Friends leaderboards across longest, globetrotters, and top_players', async () => {
    const now = Date.UTC(2026, 11, 11, 12, 0, 0);
    const repo = createDemoRepository(undefined, { nowFn: () => now, disableStorage: true });

    // Distinct avatars for @maya_ny vs @hana_jp
    const seedUsers = buildSeedUsers(now);
    const maya = seedUsers.find((u) => u.username === 'maya_ny')!;
    const hana = seedUsers.find((u) => u.username === 'hana_jp')!;
    expect(maya.avatarUrl).not.toBe(hana.avatarUrl);

    // 1. LONGEST CHAINS across all 3 scopes
    const worldLongest = await repo.getLeaderboard('world', 'longest');
    expect(worldLongest[0].shortCode).toBe('LNK-7210');
    expect(worldLongest[0].metricLabel).toBe('people');
    expect(worldLongest[0].metricValue).toBe(118);
    expect(worldLongest.slice(0, 5).map((e) => e.shortCode)).toEqual([
      'LNK-7210',
      'LNK-6845',
      'LNK-5931',
      'LNK-4402',
      'LNK-3189',
    ]);

    // My Country (US) Longest: only chains whose creator OR current holder is in US
    const countryLongest = await repo.getLeaderboard('country', 'longest');
    expect(countryLongest.map((e) => e.shortCode)).toEqual([
      'LNK-8492',
      'LNK-9104',
      'LNK-2048',
      'LNK-3041',
      'LNK-9215',
    ]);
    expect(countryLongest[0].metricValue).toBe(14);
    for (const foreignCode of ['LNK-7210', 'LNK-6845', 'LNK-5931', 'LNK-4402', 'LNK-3189', 'LNK-7721']) {
      expect(countryLongest.some((e) => e.shortCode === foreignCode)).toBe(false);
    }

    // Friends Longest: led by #LNK-5931 (76 people), excludes non-friend global mega-chains
    const friendsLongest = await repo.getLeaderboard('friends', 'longest');
    expect(friendsLongest[0].shortCode).toBe('LNK-5931');
    expect(friendsLongest[0].metricValue).toBe(76);
    expect(friendsLongest[1].shortCode).toBe('LNK-8492');
    expect(friendsLongest.map((e) => e.shortCode)).toEqual([
      'LNK-5931',
      'LNK-8492',
      'LNK-9104',
      'LNK-2048',
      'LNK-3041',
      'LNK-9215',
      'LNK-7721',
    ]);
    for (const nonFriendMega of ['LNK-7210', 'LNK-6845', 'LNK-4402', 'LNK-3189']) {
      expect(friendsLongest.some((e) => e.shortCode === nonFriendMega)).toBe(false);
    }

    // 2. GLOBETROTTERS across all 3 scopes
    const globalGlobe = await repo.getLeaderboard('world', 'globetrotters');
    expect(globalGlobe[0].shortCode).toBe('LNK-7210');
    expect(globalGlobe[0].metricLabel).toBe('countries');
    expect(globalGlobe[0].metricValue).toBe(12);
    expect(globalGlobe.slice(0, 5).map((e) => e.shortCode)).toEqual([
      'LNK-7210',
      'LNK-6845',
      'LNK-5931',
      'LNK-4402',
      'LNK-3189',
    ]);

    // Current user Alex is in US -> My Country Globetrotters ranks strictly by distinct US cities
    // Tie-breaker: totalDistanceKm DESC -> uniqueCountriesCount DESC -> active DESC
    const nationalGlobe = await repo.getLeaderboard('country', 'globetrotters');
    expect(nationalGlobe.map((e) => e.shortCode)).toEqual([
      'LNK-9104',
      'LNK-9215',
      'LNK-8492',
      'LNK-2048',
      'LNK-3041',
    ]);
    expect(nationalGlobe[0].shortCode).toBe('LNK-9104');
    expect(nationalGlobe[0].metricLabel).toBe('cities');
    expect(nationalGlobe[0].metricValue).toBe(4);
    expect(nationalGlobe[0].uniqueCitiesCount).toBe(4);
    expect(nationalGlobe[1].shortCode).toBe('LNK-9215');
    expect(nationalGlobe[1].metricValue).toBe(2);
    // #LNK-8492 has 4 global cities, but only 1 US city (San Francisco)
    expect(nationalGlobe[2].shortCode).toBe('LNK-8492');
    expect(nationalGlobe[2].metricValue).toBe(1);

    const friendsGlobe = await repo.getLeaderboard('friends', 'globetrotters');
    expect(friendsGlobe[0].shortCode).toBe('LNK-5931');
    expect(friendsGlobe[0].metricLabel).toBe('countries');
    expect(friendsGlobe[0].metricValue).toBe(9);
    for (const nonFriendMega of ['LNK-7210', 'LNK-6845', 'LNK-4402', 'LNK-3189']) {
      expect(friendsGlobe.some((e) => e.shortCode === nonFriendMega)).toBe(false);
    }

    // 3. TOP PLAYERS across all 3 scopes
    const worldPlayers = await repo.getLeaderboard('world', 'top_players');
    expect(worldPlayers[0].entryType).toBe('player');
    expect(worldPlayers[0].username).toBe('mateo_es');
    expect(worldPlayers.some((p) => p.username === 'kenji')).toBe(true);
    expect(worldPlayers.some((p) => p.username === 'amara_ng')).toBe(true);

    const countryPlayers = await repo.getLeaderboard('country', 'top_players');
    expect(countryPlayers.map((p) => p.username)).toEqual([
      'maya_ny',
      'chloe_chi',
      'alex_wander',
      'leo_tx',
    ]);
    expect(countryPlayers.every((p) => p.countryCode === 'US')).toBe(true);

    const friendsPlayers = await repo.getLeaderboard('friends', 'top_players');
    expect(friendsPlayers.map((p) => p.username)).toEqual([
      'mateo_es',
      'hana_jp',
      'sofia_ar',
      'liam_uk',
      'lucas_br',
      'maya_ny',
      'alex_wander',
    ]);
    expect(friendsPlayers.some((p) => p.username === 'kenji')).toBe(false);
    expect(friendsPlayers.some((p) => p.username === 'nina_de')).toBe(false);
  });

  it('excludes foreign-created foreign-held chains that visited only 1 national city from My Country leaderboards', async () => {
    const now = Date.UTC(2026, 11, 11, 12, 0, 0);
    const repo = createDemoRepository(undefined, { nowFn: () => now, disableStorage: true });

    // #LNK-8492 was created in AR (@sofia_ar) and currently held by @alex_wander in US (1 US city: San Francisco).
    // Once Alex passes #LNK-8492 to @lucas_br (Brazil), neither creator nor holder is US and it has < 2 US cities.
    const held = await repo.getHeldLinks();
    const link8492 = held.find((l) => l.shortCode === 'LNK-8492')!;
    const lucasId = '11111111-1111-4111-8111-111111111105';
    await repo.passLinkToFriend(link8492.id, lucasId);

    const countryLongestAfter = await repo.getLeaderboard('country', 'longest');
    expect(countryLongestAfter.some((e) => e.shortCode === 'LNK-8492')).toBe(false);

    const countryGlobeAfter = await repo.getLeaderboard('country', 'globetrotters');
    expect(countryGlobeAfter.some((e) => e.shortCode === 'LNK-8492')).toBe(false);
  });

  it('supports claiming shared invite link #LNK-7721 (even for signed-out guest) and friend nudge cooldown', async () => {
    let now = Date.UTC(2026, 11, 11, 12, 0, 0);
    const repo = createDemoRepository(undefined, { nowFn: () => now, disableStorage: true });
    const cfg = getGameConfig();

    // Sign out first, then claim LNK-7721 -> auto-provisions guest and catches link
    await repo.signOut();
    expect(await repo.getCurrentUser()).toBeNull();

    const claimed = await repo.claimSharedLink('LNK-7721');
    const guest = (await repo.getCurrentUser())!;
    expect(guest).not.toBeNull();
    expect(claimed.link.currentHolderId).toBe(guest.id);
    expect(claimed.passes[claimed.passes.length - 1].passType).toBe('invite_claim');

    // Reset to Alex and verify incoming requests (@nina_de, @omar_eg) + nudge cooldown
    await repo.resetDemo();
    const friends = await repo.getFriends();
    const incoming = friends.filter((f) => f.isIncoming);
    expect(incoming.map((f) => f.friend.username).sort()).toEqual(['nina_de', 'omar_eg']);

    const accepted = await repo.respondFriendRequest(incoming[0].id, true);
    expect(accepted?.status).toBe('accepted');

    await repo.nudgeFriend(accepted!.id);
    await expect(repo.nudgeFriend(accepted!.id)).rejects.toThrow(/cooldown/i);

    now += (cfg.nudgeCooldownHours * 60 + 1) * MINUTE_MS;
    const nudgeAgain = await repo.nudgeFriend(accepted!.id);
    expect(nudgeAgain.nudgedAt).toBeTruthy();
  });

  it('allows buying and equipping unlocked cosmetics and enforces coin balances', async () => {
    const now = Date.UTC(2026, 11, 11, 12, 0, 0);
    const repo = createDemoRepository(undefined, { nowFn: () => now, disableStorage: true });

    // Cannot equip locked cosmetic before purchasing
    await expect(repo.equipCosmetic('sunset_coral')).rejects.toThrow(/unlock/i);

    const before = (await repo.getCurrentUser())!;
    const afterBuy = await repo.buyCosmetic('mint_breeze'); // 25 coins
    expect(afterBuy.coins).toBe(before.coins - 25);
    expect(afterBuy.unlockedCosmetics).toContain('mint_breeze');

    const afterEquip = await repo.equipCosmetic('mint_breeze');
    expect(afterEquip.equippedThreadColor).toBe('mint_breeze');

    // Insufficient coins throws
    await expect(repo.buyCosmetic('rainbow_spark')).rejects.toThrow(/insufficient coins/i);
  });
});

describe('Bilingual i18n Dictionaries', () => {
  it('interpolates Rioplatense Spanish and Stitch English strings cleanly', async () => {
    const { en } = await import('@/i18n/en');
    const { es } = await import('@/i18n/es');
    const { translate } = await import('@/i18n/translate');

    expect(translate('es', 'home.haveLinks', { count: 2 })).toBe('¡Tenés 2 eslabones!');
    expect(translate('en', 'home.haveLinks', { count: 2 })).toBe(
      'You have 2 Links! (Tap to Pass)',
    );
    expect(translate('es', 'tray.urgentBadge')).toBe('¡Apurate!');
    expect(translate('en', 'tray.urgentBadge')).toBe('Hurry up!');

    // Verify top-level key parity between en and es
    expect(Object.keys(es).sort()).toEqual(Object.keys(en).sort());
  });

  it('detects Spanish or English from device/Accept-Language headers and defaults others to English', async () => {
    const {
      parseAcceptLanguageHeader,
      parseSavedLanguage,
      resolveSupportedLanguage,
    } = await import('@/i18n/detect');

    expect(parseSavedLanguage('es')).toBe('es');
    expect(parseSavedLanguage('EN')).toBe('en');
    expect(parseSavedLanguage('fr')).toBeNull();

    expect(resolveSupportedLanguage(['es-AR', 'en-US'])).toBe('es');
    expect(resolveSupportedLanguage(['es_MX'])).toBe('es');
    expect(resolveSupportedLanguage(['en-GB', 'es-ES'])).toBe('en');
    expect(resolveSupportedLanguage(['pt-BR', 'fr-FR', 'de-DE', 'ja-JP'])).toBe('en');
    expect(resolveSupportedLanguage([])).toBe('en');

    expect(
      resolveSupportedLanguage(parseAcceptLanguageHeader('fr-FR,fr;q=0.9,es-ES;q=0.8,en;q=0.7')),
    ).toBe('es');
    expect(
      resolveSupportedLanguage(parseAcceptLanguageHeader('en-US,en;q=0.9,es;q=0.8')),
    ).toBe('en');
    expect(
      resolveSupportedLanguage(parseAcceptLanguageHeader('pt-BR,pt;q=0.9,ja;q=0.8')),
    ).toBe('en');
    expect(resolveSupportedLanguage(parseAcceptLanguageHeader(''))).toBe('en');
  });
});

describe('Country ISO Mapping & Map Highlighting', () => {
  it('maps world-atlas numeric IDs to alpha-2 codes and highlights only active chain countries', async () => {
    const { feature } = await import('topojson-client');
    const worldAtlas = (await import('world-atlas/countries-110m.json')).default;
    const {
      ALPHA2_TO_NUMERIC,
      NUMERIC_TO_ALPHA2,
      resolveHighlightedCountryFeatureIds,
    } = await import('@/lib/countryIso');

    expect(NUMERIC_TO_ALPHA2['032']).toBe('AR');
    expect(ALPHA2_TO_NUMERIC.AR).toBe('032');
    expect(ALPHA2_TO_NUMERIC.US).toBe('840');
    expect(ALPHA2_TO_NUMERIC.JP).toBe('392');

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = feature(worldAtlas as any, (worldAtlas as any).objects.countries);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const features = (raw as any).features.filter((f: any) => String(f.id ?? '') !== '010');

    const repo = createDemoRepository(undefined, { disableStorage: true });
    const allChains = await repo.getActiveChains();
    const myChains = allChains.filter(
      (c) =>
        c.currentHolderId === DEMO_CURRENT_USER_ID ||
        c.creatorId === DEMO_CURRENT_USER_ID ||
        c.previousHolderId === DEMO_CURRENT_USER_ID ||
        c.passes?.some(
          (p) => p.toUserId === DEMO_CURRENT_USER_ID || p.fromUserId === DEMO_CURRENT_USER_ID,
        ),
    );

    const allHighlighted = resolveHighlightedCountryFeatureIds(features, allChains);
    const myHighlighted = resolveHighlightedCountryFeatureIds(features, myChains);

    // All active chains visit AR, US, JP, etc.
    expect(allHighlighted.has('032')).toBe(true);
    expect(allHighlighted.has('840')).toBe(true);
    expect(allHighlighted.size).toBeGreaterThanOrEqual(myHighlighted.size);

    // Single chain with unknown countryCode ('XX') should still highlight via coordinate geoContains fallback (Argentina)
    const coordFallbackSet = resolveHighlightedCountryFeatureIds(features, [
      {
        ...allChains[0],
        creatorCountryCode: 'XX',
        currentHolderCountryCode: 'XX',
        passes: [
          {
            id: 'p-ba',
            linkId: allChains[0].id,
            fromUserId: null,
            toUserId: DEMO_CURRENT_USER_ID,
            passType: 'spawn',
            city: 'Buenos Aires',
            country: 'Unknown',
            countryCode: 'XX',
            lat: -34.61315,
            lng: -58.37723,
            distanceKm: 0,
            passedAt: new Date().toISOString(),
          },
        ],
      },
    ]);
    expect(coordFallbackSet.has('032')).toBe(true);
    expect(coordFallbackSet.size).toBe(1);
  });
});


