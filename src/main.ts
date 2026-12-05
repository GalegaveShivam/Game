import * as THREE from 'three';
import './style.css';
import { ThirdPersonCamera } from './camera/ThirdPersonCamera';
import { CollisionSystem } from './core/CollisionSystem';
import { Engine } from './core/Engine';
import { InputManager } from './core/InputManager';
import type { GameState, LandmarkInfo } from './core/Types';
import { NpcSystem } from './npcs/NpcSystem';
import { StreetAnimals } from './npcs/StreetAnimals';
import { PlayerController } from './player/PlayerController';
import { AudioSystem } from './systems/AudioSystem';
import { CollectiblesSystem } from './systems/CollectiblesSystem';
import { CombatSystem, type WeaponId } from './systems/CombatSystem';
import { DayNightSystem } from './systems/DayNightSystem';
import { DiscoverySystem } from './systems/DiscoverySystem';
import { MissionSystem } from './systems/MissionSystem';
import { ParticleSystem } from './systems/ParticleSystem';
import { PoliceSystem } from './systems/PoliceSystem';
import { ProgressionSystem } from './systems/ProgressionSystem';
import { WeatherSystem } from './systems/WeatherSystem';
import { ZombieSystem } from './systems/ZombieSystem';
import type { DrivableVehicle } from './traffic/DrivableVehicle';
import { TrafficSystem } from './traffic/TrafficSystem';
import { HUD } from './ui/HUD';
import { OldHyderabadWorld } from './world/OldHyderabadWorld';

const SPAWN_POS = new THREE.Vector3(0, 0, 32);

class HyderabadGame {
  private engine: Engine;
  private collision: CollisionSystem;
  private input: InputManager;
  private player: PlayerController;
  private cameraController: ThirdPersonCamera;
  private world: OldHyderabadWorld;
  private traffic: TrafficSystem;
  private npcs: NpcSystem;
  private animals: StreetAnimals;
  private audio: AudioSystem;
  private discovery: DiscoverySystem;
  private dayNight: DayNightSystem;
  private particles: ParticleSystem;
  private police: PoliceSystem;
  private missions: MissionSystem;
  private combat: CombatSystem;
  private weather: WeatherSystem;
  private collectibles: CollectiblesSystem;
  private progression: ProgressionSystem;
  private zombies: ZombieSystem;
  private hud: HUD;

  private state: GameState = 'menu';
  private camTarget = new THREE.Vector3();
  private activeVehicle: DrivableVehicle | null = null;
  private rupees = 300;
  private gpsTarget: { name: string; pos: THREE.Vector3 } | null = null;
  private chaiBuffTimer = 0;

  constructor(container: HTMLElement) {
    this.engine = new Engine(container);
    this.collision = new CollisionSystem();
    this.audio = new AudioSystem();
    this.discovery = new DiscoverySystem();
    this.dayNight = new DayNightSystem(this.engine.scene);
    this.particles = new ParticleSystem(this.engine.scene);
    this.police = new PoliceSystem(this.engine.scene);
    this.missions = new MissionSystem(this.engine.scene);
    this.combat = new CombatSystem(this.engine.scene);
    this.weather = new WeatherSystem(this.engine.scene);
    this.collectibles = new CollectiblesSystem(this.engine.scene);
    this.progression = new ProgressionSystem();
    this.zombies = new ZombieSystem(this.engine.scene);

    this.input = new InputManager(this.engine.renderer.domElement, () => {
      if (this.state !== 'playing') return;
      if (this.hud.isAmmuShopOpen()) {
        this.closeAmmuShop();
      } else if (this.hud.isPhoneOpen()) {
        this.hud.hidePhone();
      } else if (this.hud.isModalVisible()) {
        this.hud.hideModal();
      } else {
        this.pauseGame();
      }
    });

    this.hud = new HUD(container, {
      onStartGame: () => this.startGame(),
      onResumeGame: () => this.resumeGame(),
      onPauseGame: () => this.pauseGame(),
      onResetPlayer: () => this.resetPlayerPosition(),
      onToggleMute: () => {
        const nextMuted = !this.audio.isMuted();
        this.audio.setMuted(nextMuted);
        return nextMuted;
      },
      onCycleTime: () => this.engine.cycleTimeOfDay(),
      onToggleWeather: () => this.toggleWeather(),
      onToggleViewMode: () => this.cameraController.toggleViewMode(),
      onToggleRadio: () => this.audio.toggleRadio(),
      onSensitivityChange: (scale) => {
        this.cameraController.sensitivityScale = scale;
      },
      onSelectWeapon: (id) => this.selectWeapon(id),
      onBuyAmmuItem: (item) => this.handleBuyAmmuItem(item),
      onCloseAmmuShop: () => this.closeAmmuShop(),
      onPhoneAction: (action) => this.handlePhoneAction(action),
      onClosePhone: () => this.hud.hidePhone(),
      onResetSave: () => this.handleResetSave(),
      onToggleZombieMode: () => this.toggleZombieMode(),
    });

    this.world = new OldHyderabadWorld(
      this.engine.scene,
      this.collision,
      (landmark) => this.handleInspectLandmark(landmark),
      () => this.handleChaiInteract(),
      (title, body) => this.handleStallModal(title, body),
      (up) => this.handleClimbBalcony(up),
      () => this.openAmmuShop()
    );

    this.weather.bindRoadMaterial(this.world.roads.asphaltMat);
    this.dayNight.registerEmissiveMaterial(this.world.props.lampGlobeMat);
    this.dayNight.registerEmissiveMaterial(this.world.laadBazaar.bulbMat);
    this.dayNight.registerEmissiveMaterial(this.world.charminar.lanternMat);

    this.player = new PlayerController(this.engine.scene, SPAWN_POS);
    this.cameraController = new ThirdPersonCamera();
    this.traffic = new TrafficSystem(this.engine.scene);
    this.npcs = new NpcSystem(this.engine.scene, this.world.stalls.stalls);
    this.animals = new StreetAnimals(this.engine.scene);

    this.hud.setState('menu');
    this.restoreSavedState();
    this.engine.setUpdateCallback((dt, elapsed) => this.update(dt, elapsed));
    this.engine.start();

    (window as unknown as { __HYD_GAME__?: HyderabadGame }).__HYD_GAME__ = this;
  }

  public getDebugSnapshot() {
    return {
      state: this.state,
      playerPos: {
        x: Number(this.player.position.x.toFixed(2)),
        y: Number(this.player.position.y.toFixed(2)),
        z: Number(this.player.position.z.toFixed(2)),
      },
      cameraYaw: Number(this.cameraController.yaw.toFixed(3)),
      viewMode: this.cameraController.viewMode,
      district: this.world.getDistrictAt(this.player.position.x, this.player.position.z),
      discoveredLandmarks: this.world.landmarks.filter((l) => l.discovered).map((l) => l.id),
      fallenNpcs: this.npcs.getFallenCount(),
      wantedLevel: this.police.wantedLevel,
      rupees: this.rupees,
      pearls: this.collectibles.getCollectedCount(),
      xp: this.progression.xp,
      rank: this.progression.getRankInfo().title,
      streak: this.progression.streak,
      weather: this.weather.mode,
      timeOfDay: this.engine.getTimeOfDay(),
      zombiesActive: this.zombies.isActive,
      zombieKills: this.zombies.kills,
      activeVehicleKind: this.activeVehicle?.model.kind ?? null,
    };
  }

  private saveProgress(): void {
    const ownedWeapons = (Object.keys(this.combat.slots) as WeaponId[]).filter(
      (id) => this.combat.slots[id].owned
    );
    this.progression.save({
      rupees: this.rupees,
      xp: this.progression.xp,
      streak: this.progression.streak,
      jobsCompleted: this.progression.jobsCompleted,
      bestStuntMeters: this.progression.bestStuntMeters,
      discoveredLandmarks: this.world.landmarks.filter((l) => l.discovered).map((l) => l.id),
      collectedPearls: this.collectibles.pearls.filter((p) => p.collected).map((p) => p.id),
      ownedWeapons,
    });
  }

  private restoreSavedState(): void {
    const saved = this.progression.load();
    if (!saved) return;
    this.rupees = saved.rupees;
    for (const lm of this.world.landmarks) {
      if (saved.discoveredLandmarks.includes(lm.id)) lm.discovered = true;
    }
    for (const p of this.collectibles.pearls) {
      if (saved.collectedPearls.includes(p.id)) {
        p.collected = true;
        p.mesh.visible = false;
      }
    }
    for (const wId of saved.ownedWeapons) {
      if (wId !== 'fists') this.combat.grantWeapon(wId);
    }
    this.combat.selectSlot('fists');
  }

  private handleResetSave(): void {
    this.progression.resetAll();
    this.rupees = 300;
    this.gpsTarget = null;
    for (const lm of this.world.landmarks) lm.discovered = false;
    for (const p of this.collectibles.pearls) {
      p.collected = false;
      p.mesh.visible = true;
    }
    for (const id of ['lathi', 'pistol', 'shotgun', 'ak47', 'rpg'] as const) {
      this.combat.slots[id].owned = false;
    }
    if (this.zombies.isActive) {
      this.zombies.setActive(false, SPAWN_POS);
      this.engine.setZombieAtmosphere(false);
    }
    this.combat.selectSlot('fists');
    this.player.setEquippedWeapon('fists');
    this.resetPlayerPosition();
    this.hud.showBannerToast('New Game', 'Save Reset', 'Fresh Old Hyderabad start (₹300)');
  }

  private awardXp(amount: number): void {
    const res = this.progression.addXp(amount);
    if (res.leveledUp) {
      this.audio.playDiscoveryChime();
      this.hud.showBannerToast('Rank Up!', `Lv.${res.level} ${res.title}`, 'Your reputation across Old Hyderabad grew!');
    }
    this.saveProgress();
  }

  private toggleWeather() {
    const mode = this.weather.toggleWeather();
    this.audio.setRaining(mode === 'rain');
    this.hud.showBannerToast(
      'Hyderabad Weather',
      mode === 'rain' ? 'Monsoon Rain' : 'Clear Skies',
      mode === 'rain' ? 'Wet streets & monsoon showers' : 'Deccan sunshine returns'
    );
    return mode;
  }

  private toggleZombieMode(): boolean {
    const active = this.zombies.toggle(this.player.position);
    this.engine.setZombieAtmosphere(active);
    this.audio.playDiscoveryChime();
    this.hud.showBannerToast(
      active ? '☣ Zombie Apocalypse' : 'Hyderabad Restored',
      active ? 'Horde Outbreak Active!' : 'Outbreak Cleared',
      active
        ? 'Survive waves across Charminar & Miyapur! Use AK-47, RPG & Police Super Car!'
        : 'Normal Deccan streets restored.'
    );
    return active;
  }

  private triggerPoliceEmpBlast(): void {
    if (!this.activeVehicle || !this.police.canUseEmp()) return;
    this.police.consumeEmpCooldown();
    this.audio.playEmpShockwave();
    this.cameraController.applyRecoil(0.06);

    const center = this.activeVehicle.position;
    const empRadius = 18;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      this.particles.spawn(
        center.x + Math.cos(a) * 2.2,
        center.y + 0.8,
        center.z + Math.sin(a) * 2.2,
        Math.cos(a) * 16,
        2.5,
        Math.sin(a) * 16,
        i % 2 === 0 ? '#38bdf8' : '#ef4444',
        0.55,
        0.45,
        1.6
      );
    }

    const allVehicles = [...this.traffic.allVehicles, ...this.police.getPoliceVehicles()];
    for (const v of allVehicles) {
      if (v === this.activeVehicle) continue;
      const dx = v.position.x - center.x;
      const dz = v.position.z - center.z;
      const d = Math.hypot(dx, dz);
      if (d <= empRadius && d > 0.1) {
        const push = (1 - d / empRadius) * 22;
        v.applyExternalImpulse((dx / d) * push, (dz / d) * push, 0.28);
      }
    }

    const zKills = this.zombies.applyExplosion(center, empRadius, 240);
    if (zKills > 0) {
      this.rupees += zKills * 25;
      this.awardXp(zKills * 35);
    }
    this.police.applyExplosion(center, empRadius, 140);
    this.hud.showBannerToast('⚡ POLICE EMP BLAST', 'Shockwave Unleash!', 'Nearby traffic & zombies blasted away!');
  }

  private handlePhoneAction(action: string): void {
    this.audio.playInteractTone();
    const gpsMap: Record<string, { name: string; pos: THREE.Vector3 }> = {
      gps_charminar: { name: 'Charminar', pos: new THREE.Vector3(0, 0, 0) },
      gps_laad: { name: 'Laad Bazaar', pos: new THREE.Vector3(-56, 0, 0) },
      gps_mecca: { name: 'Mecca Masjid', pos: new THREE.Vector3(-68, 0, 64) },
      gps_gulzar: { name: 'Gulzar Houz', pos: new THREE.Vector3(0, 0, -138) },
      gps_chowmahalla: { name: 'Chowmahalla Palace', pos: new THREE.Vector3(-198, 0, 0) },
      gps_ammu: { name: 'Ammu-Nation', pos: new THREE.Vector3(35, 0, -12.2) },
      gps_stuntpark: { name: 'Charminar Stunt Park', pos: new THREE.Vector3(146, 0, 75) },
      gps_musi: { name: 'Musi River & Nayapul', pos: new THREE.Vector3(0, 0, -345) },
      gps_tankbund: { name: 'Hussain Sagar & Buddha', pos: new THREE.Vector3(-258, 0, -935) },
      gps_ameerpet: { name: 'Ameerpet Metro Hub', pos: new THREE.Vector3(-620, 0, -1280) },
      gps_miyapur: { name: 'Miyapur Terminal', pos: new THREE.Vector3(-1400, 0, -2120) },
    };

    if (gpsMap[action]) {
      this.gpsTarget = gpsMap[action];
      this.hud.showBannerToast('GPS Set', this.gpsTarget.name, 'Follow the blue line on your mini-map');
      this.hud.hidePhone();
      return;
    }

    if (action === 'gps_clear') {
      this.gpsTarget = null;
      this.hud.hidePhone();
      return;
    }

    if (
      action === 'summon_auto' ||
      action === 'summon_bike' ||
      action === 'summon_supercar' ||
      action === 'summon_jeep' ||
      action === 'summon_sportbike'
    ) {
      const costMap: Record<string, { cost: number; kind: 'auto' | 'bike' | 'supercar' | 'jeep' | 'sportbike'; label: string }> = {
        summon_auto: { cost: 40, kind: 'auto', label: 'Auto-Rickshaw Arrived' },
        summon_bike: { cost: 40, kind: 'bike', label: 'Motorbike Arrived' },
        summon_sportbike: { cost: 50, kind: 'sportbike', label: 'Ninja Superbike Arrived' },
        summon_jeep: { cost: 60, kind: 'jeep', label: 'Nizam 4x4 Thar Arrived' },
        summon_supercar: { cost: 90, kind: 'supercar', label: 'Deccan GT Supercar Arrived' },
      };
      const cfg = costMap[action];
      if (this.rupees < cfg.cost) {
        this.hud.showBannerToast('Hyd-Phone', `Need ₹${cfg.cost}`, 'Earn Rupees from Stunts, Zombies, or Jobs!');
        return;
      }
      this.rupees -= cfg.cost;
      this.traffic.summonRideNear(this.player.position, cfg.kind);
      this.hud.showBannerToast('Ride Delivered', cfg.label, 'Press F nearby to drive!');
      this.hud.hidePhone();
      return;
    }

    if (action === 'toggle_zombie') {
      this.toggleZombieMode();
      this.hud.hidePhone();
      return;
    }

    if (action === 'unlock_arsenal') {
      if (this.rupees < 150) {
        this.hud.showBannerToast('Hyd-Phone Supply Drop', 'Need ₹150', 'Collect Stunt Rings or complete a Fare first!');
        return;
      }
      this.rupees -= 150;
      this.combat.grantAllSuperiorArsenal();
      this.player.setEquippedWeapon(this.combat.activeWeapon);
      this.player.armor = 100;
      this.audio.playDiscoveryChime();
      this.saveProgress();
      this.hud.showBannerToast('Supply Drop!', 'Full Superior Arsenal', 'AK-47, RPG-7, Combat Shotgun, Shock Lathi & Armor equipped!');
      this.hud.hidePhone();
      return;
    }

    if (action === 'clear_wanted') {
      if (this.police.wantedLevel === 0) {
        this.hud.showBannerToast('Hyd-Phone', 'No Wanted Stars', 'You are currently clear.');
        return;
      }
      if (this.rupees < 120) {
        this.hud.showBannerToast('Hyd-Phone', 'Need ₹120', 'Not enough Rupees to clear your record.');
        return;
      }
      this.rupees -= 120;
      this.police.clearWanted();
      this.hud.showBannerToast('Record Cleared', 'Wanted Level 0★', 'Hyderabad Police called off the search.');
      this.hud.hidePhone();
      return;
    }

    if (action === 'toggle_weather') {
      this.toggleWeather();
      return;
    }

    if (action === 'toggle_time') {
      const m = this.engine.cycleTimeOfDay();
      this.hud.showBannerToast('Atmosphere', `Time: ${m.toUpperCase()}`, '');
      return;
    }

    if (action === 'start_job') {
      if (this.missions.activeMission) {
        this.hud.showBannerToast('Active Job', this.missions.activeMission.title, 'Finish current job first!');
      } else {
        this.triggerStartJob();
      }
      this.hud.hidePhone();
      return;
    }

    if (action === 'repair_vehicle') {
      if (!this.activeVehicle) {
        this.hud.showBannerToast('Mechanic', 'Enter a Vehicle First', 'Sit in any vehicle to repair it.');
        return;
      }
      if (this.rupees < 50) {
        this.hud.showBannerToast('Mechanic', 'Need ₹50', '');
        return;
      }
      this.rupees -= 50;
      this.activeVehicle.health = 100;
      this.activeVehicle.boostCharge = 100;
      this.audio.playDiscoveryChime();
      this.saveProgress();
      this.hud.showBannerToast('Mechanic', 'Vehicle Repaired!', 'Engine 100% & Nitro full');
      this.hud.hidePhone();
    }
  }

  private triggerStartJob(): void {
    const m = this.missions.startMission(
      this.activeVehicle,
      this.progression.getStreakMultiplier()
    );
    if (m.wantedRisk > 0) {
      this.police.reportOffense(m.wantedRisk, this.player.position);
    }
    this.audio.playDiscoveryChime();
    this.hud.showBannerToast('Job Started', m.title, `Head to ${m.targetName} for ₹${m.reward}`);
  }

  private startGame(): void {
    this.state = 'playing';
    this.hud.setState('playing');
    this.input.setEnabled(true);
    this.audio.start();
    this.cameraController.resetBehindPlayer(this.player.getCameraTarget(this.camTarget), 0);
    this.input.requestPointerLock();
  }

  private resumeGame(): void {
    this.state = 'playing';
    this.hud.setState('playing');
    this.input.setEnabled(true);
    this.audio.start();
    this.input.requestPointerLock();
  }

  private pauseGame(): void {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.input.setEnabled(false);
    this.input.releasePointerLock();
    this.hud.setState('paused');
  }

  private resetPlayerPosition(): void {
    if (this.activeVehicle) {
      if (!this.police.releasePoliceVehicle(this.activeVehicle)) {
        this.traffic.releaseVehicle(this.activeVehicle);
      }
      this.activeVehicle = null;
    }
    if (this.hud.isAmmuShopOpen()) {
      this.hud.hideAmmuShop();
    }
    if (this.hud.isPhoneOpen()) {
      this.hud.hidePhone();
    }
    this.police.resetUnitsToPatrol();
    this.player.armor = 0;
    this.player.reset(SPAWN_POS);
    this.cameraController.resetBehindPlayer(this.player.getCameraTarget(this.camTarget), 0);
    this.resumeGame();
  }

  private selectWeapon(id: WeaponId): void {
    if (this.combat.selectSlot(id)) {
      this.player.setEquippedWeapon(id);
      this.audio.playInteractTone();
    }
  }

  private openAmmuShop(): void {
    this.audio.playInteractTone();
    if (this.hud.isAmmuShopOpen()) {
      this.closeAmmuShop();
      return;
    }
    this.input.releasePointerLock();
    this.hud.showAmmuShop(this.rupees, this.combat.slots);
  }

  private closeAmmuShop(): void {
    this.hud.hideAmmuShop();
  }

  private handleBuyAmmuItem(item: 'lathi' | 'pistol' | 'shotgun' | 'ak47' | 'rpg' | 'armor'): void {
    if (item === 'armor') {
      if (this.rupees < 100) {
        this.hud.showBannerToast('Ammu-Nation', 'Need ₹100', 'Earn Rupees from Stunts, Jobs, or Zombies!');
        return;
      }
      this.rupees -= 100;
      this.player.armor = 100;
      this.audio.playDiscoveryChime();
      this.hud.refreshAmmuShop(this.rupees, this.combat.slots);
      return;
    }

    const slot = this.combat.slots[item];
    const priceTable: Record<'lathi' | 'pistol' | 'shotgun' | 'ak47' | 'rpg', { buy: number; ammo: number }> = {
      lathi: { buy: 60, ammo: 0 },
      pistol: { buy: 120, ammo: 40 },
      shotgun: { buy: 220, ammo: 60 },
      ak47: { buy: 300, ammo: 70 },
      rpg: { buy: 450, ammo: 100 },
    };
    const cost = slot.owned ? priceTable[item].ammo : priceTable[item].buy;

    if (cost === 0) {
      this.selectWeapon(item);
      return;
    }
    if (this.rupees < cost) {
      this.hud.showBannerToast('Ammu-Nation', `Need ₹${cost}`, 'Complete a Fare or Delivery job to earn Rupees!');
      return;
    }

    this.rupees -= cost;
    this.combat.grantWeapon(item);
    this.player.setEquippedWeapon(item);
    this.audio.playDiscoveryChime();
    this.saveProgress();
    this.hud.refreshAmmuShop(this.rupees, this.combat.slots);
  }

  private handleInspectLandmark(landmark: LandmarkInfo): void {
    this.audio.playInteractTone();
    if (this.hud.isModalVisible()) {
      this.hud.hideModal();
    } else {
      this.hud.showModal(`${landmark.name} — ${landmark.subtitle}`, landmark.history);
    }
  }

  private handleChaiInteract(): void {
    this.audio.playInteractTone();
    if (this.hud.isModalVisible()) {
      this.hud.hideModal();
      return;
    }
    if (this.rupees >= 20) {
      this.rupees -= 20;
      this.player.health = Math.min(100, this.player.health + 30);
      this.player.stamina = 100;
      this.chaiBuffTimer = 30;
      this.saveProgress();
      this.hud.showModal(
        'Nimrah Cafe — Irani Chai (₹20)',
        'You enjoy saffron-kissed Irani Chai and warm Osmania biscuits (+30 Health, Full Stamina & 30s Chai Rush!).'
      );
    } else {
      this.hud.showModal('Nimrah Cafe', 'Not enough Rupees (₹20 needed). Complete a Fare or Biryani Delivery job!');
    }
  }

  private handleStallModal(title: string, body: string): void {
    this.audio.playInteractTone();
    if (this.hud.isModalVisible()) {
      this.hud.hideModal();
      return;
    }
    if (title.includes('Biryani') && this.rupees >= 80) {
      this.rupees -= 80;
      this.player.health = Math.min(100, this.player.health + 60);
      this.hud.showModal(`${title} (₹80)`, `${body} (+60 Health restored!)`);
    } else if (title.includes('Mango') && this.rupees >= 40) {
      this.rupees -= 40;
      this.player.health = Math.min(100, this.player.health + 40);
      this.player.stamina = Math.min(100, this.player.stamina + 50);
      this.hud.showModal(`${title} (₹40)`, `${body} (+40 Health, +50 Stamina!)`);
    } else {
      this.hud.showModal(title, body);
    }
  }

  private handleClimbBalcony(up: boolean): void {
    if (this.activeVehicle) return;
    this.audio.playInteractTone();
    if (up) {
      this.player.teleportTo(new THREE.Vector3(-4.3, 16.08, 11.1));
      this.hud.showBannerToast('Charminar Gallery', 'Upper Balcony (16m)', 'View over Laad Bazaar, Mecca Masjid & Gulzar Houz');
    } else {
      this.player.teleportTo(new THREE.Vector3(-4.3, 0.38, 7.6));
    }
  }

  private handleBustedOrWasted(reason: 'busted' | 'wasted'): void {
    const fine = Math.min(this.rupees, 50);
    this.rupees = Math.max(0, this.rupees - fine);
    this.progression.streak = 0;
    if (this.activeVehicle) {
      if (!this.police.releasePoliceVehicle(this.activeVehicle)) {
        this.traffic.releaseVehicle(this.activeVehicle);
      }
      this.activeVehicle = null;
    }
    this.police.resetUnitsToPatrol();
    this.player.reset(SPAWN_POS);
    this.cameraController.resetBehindPlayer(this.player.getCameraTarget(this.camTarget), 0);
    this.saveProgress();
    this.hud.showBannerToast(
      reason === 'busted' ? 'Busted by Hyderabad Police' : 'Recovered',
      reason === 'busted' ? `Fine: ₹${fine}` : 'Osmania Hospital Discharge',
      reason === 'busted'
        ? 'Constables caught you at Charminar Plaza.'
        : 'Back on your feet at Charminar Plaza.'
    );
  }

  private update(dt: number, elapsed: number): void {
    const allWithPolice = [...this.traffic.allVehicles, ...this.police.getPoliceVehicles()];

    this.world.update(dt, elapsed, this.collision, allWithPolice, this.player.position);
    this.traffic.update(dt, this.player.position, this.collision, this.activeVehicle, this.world.signals);
    this.npcs.update(
      dt,
      this.collision,
      allWithPolice,
      this.player.position,
      this.player.isRunning,
      (strength) => {
        this.audio.playImpact(strength);
        if (this.state === 'playing' && strength > 0.3) {
          this.police.reportOffense(34, this.player.position);
        }
      }
    );
    this.animals.update(dt, elapsed, this.player.position);
    this.weather.update(dt, this.player.position);

    if (this.state === 'menu') {
      this.dayNight.update(this.engine.getTimeOfDay(), null);
      this.cameraController.setMenuOrbit(this.engine.camera, elapsed);
      this.engine.updateSunTarget(new THREE.Vector3(0, 0, 0));
      return;
    }

    if (this.state === 'playing') {
      const uiBlocking =
        this.hud.isAmmuShopOpen() || this.hud.isPhoneOpen() || this.hud.isModalVisible();
      this.input.setGameplayBlocked(uiBlocking);

      this.combat.update(
        dt,
        this.collision,
        this.police,
        this.zombies,
        allWithPolice,
        this.particles,
        this.audio,
        this.cameraController,
        {
          onCopKilled: () => {
            this.rupees += 75;
            this.awardXp(80);
          },
          onZombieKilled: (isBoss) => {
            this.rupees += isBoss ? 150 : 25;
            this.awardXp(isBoss ? 160 : 35);
          },
        }
      );

      // Allow closing open modals cleanly even while gameplay keys are blocked
      if (this.input.consumeJustPressed('KeyM', true)) {
        if (this.hud.isPhoneOpen()) {
          this.hud.hidePhone();
        } else if (!this.hud.isAmmuShopOpen()) {
          this.input.releasePointerLock();
          this.hud.showPhone();
        }
      }

      if (this.input.consumeJustPressed('KeyE', true)) {
        if (this.hud.isAmmuShopOpen()) {
          this.closeAmmuShop();
        } else if (this.hud.isModalVisible()) {
          this.hud.hideModal();
        } else if (!this.hud.isPhoneOpen() && this.discovery.currentInteractable) {
          this.discovery.currentInteractable.onInteract();
        }
      }

      // Weapon selection [1..6] and Reload [X]
      if (this.input.consumeJustPressed('Digit1')) this.selectWeapon('fists');
      if (this.input.consumeJustPressed('Digit2')) this.selectWeapon('lathi');
      if (this.input.consumeJustPressed('Digit3')) this.selectWeapon('pistol');
      if (this.input.consumeJustPressed('Digit4')) this.selectWeapon('shotgun');
      if (this.input.consumeJustPressed('Digit5')) this.selectWeapon('ak47');
      if (this.input.consumeJustPressed('Digit6')) this.selectWeapon('rpg');
      if (this.input.consumeJustPressed('KeyX')) {
        if (this.combat.startReload()) {
          this.audio.playInteractTone();
        }
      }
      if (this.input.consumeJustPressed('KeyK')) {
        this.toggleZombieMode();
      }

      // Time [T], Weather [V], Camera View [Z], Radio [R]
      if (this.input.consumeJustPressed('KeyT')) {
        const mode = this.engine.cycleTimeOfDay();
        this.hud.showBannerToast('Atmosphere', `Time: ${mode.toUpperCase()}`, 'Charminar & Old City lighting updated');
      }
      if (this.input.consumeJustPressed('KeyV')) {
        this.toggleWeather();
      }
      if (this.input.consumeJustPressed('KeyZ')) {
        const vm = this.cameraController.toggleViewMode();
        this.hud.showBannerToast('Camera', vm === 'first' ? 'First-Person View' : 'Third-Person View', '');
      }
      if (this.input.consumeJustPressed('KeyR')) {
        const on = this.audio.toggleRadio();
        this.hud.showBannerToast('Hyderabad Radio', on ? 'Deccani FM On' : 'Radio Off', '');
      }

      // Enter / Exit Vehicle [F] (including hijacking Police Patrol Cars!)
      if (this.input.consumeJustPressed('KeyF')) {
        if (this.activeVehicle) {
          const exitPos = this.activeVehicle.getExitPosition(this.collision);
          const heading = this.activeVehicle.heading;
          if (!this.police.releasePoliceVehicle(this.activeVehicle)) {
            this.traffic.releaseVehicle(this.activeVehicle);
          }
          this.activeVehicle = null;
          this.player.exitVehicleAt(exitPos, heading);
          this.audio.playInteractTone();
        } else {
          const nearby = this.traffic.getNearestEnterableVehicle(
            this.player.position,
            null,
            this.police.getEnterableVehicles()
          );
          if (nearby) {
            const isPolice = this.police.claimPoliceVehicle(nearby);
            if (!isPolice) {
              this.traffic.claimVehicle(nearby);
            } else {
              this.hud.showBannerToast(
                '⚡ POLICE SUPERPOWER ACTIVE',
                'Police Interceptor Hijacked!',
                'Hyper Nitro · Ram Shield · Press Q or H for EMP Shockwave!'
              );
            }
            this.activeVehicle = nearby;
            this.cameraController.yaw = nearby.heading + Math.PI;
            this.audio.playInteractTone();
          }
        }
      }

      if (this.activeVehicle && this.input.consumeJustPressed('KeyH')) {
        if (this.activeVehicle.isPoliceSuperActive()) {
          this.triggerPoliceEmpBlast();
        } else {
          this.audio.playHorn(this.activeVehicle.model.kind);
          this.npcs.notifyHorn(this.activeVehicle.position);
        }
      }

      // Start Street Job [G]
      if (
        !this.missions.activeMission &&
        (this.missions.isNearStartBeacon(this.player.position) ||
          this.activeVehicle?.model.kind === 'auto') &&
        this.input.consumeJustPressed('KeyG')
      ) {
        this.triggerStartJob();
      }

      if (this.chaiBuffTimer > 0) {
        this.chaiBuffTimer = Math.max(0, this.chaiBuffTimer - dt);
        this.player.stamina = Math.min(100, this.player.stamina + dt * 26);
      }

      let drivingFollow: { heading: number; speed: number; extraDist: number } | null = null;
      if (this.activeVehicle) {
        this.activeVehicle.updatePlayerDriven(
          dt,
          this.input,
          this.collision,
          allWithPolice,
          (strength) => {
            this.audio.playImpact(strength);
          },
          (distMeters, airTime) => {
            const reward = Math.min(180, Math.round(45 + distMeters * 4));
            this.rupees += reward;
            const isRecord = distMeters > this.progression.bestStuntMeters;
            if (isRecord) this.progression.bestStuntMeters = Math.round(distMeters);
            this.audio.playDiscoveryChime();
            this.hud.showBannerToast(
              isRecord ? 'New Stunt Record!' : 'Insane Stunt Jump!',
              `+${distMeters.toFixed(1)}m Air (+₹${reward})`,
              `Airtime: ${airTime.toFixed(2)}s • +90 XP`
            );
            this.awardXp(90);
          }
        );
        this.player.syncMountedVehicle(dt, this.activeVehicle);

        if (this.activeVehicle.isPoliceSuperActive()) {
          this.player.health = Math.min(100, this.player.health + dt * 8);
          this.player.armor = Math.min(100, this.player.armor + dt * 12);
          if (this.input.consumeAttackPressed()) {
            this.triggerPoliceEmpBlast();
          }
        }

        const kind = this.activeVehicle.model.kind;
        drivingFollow = {
          heading: this.activeVehicle.heading,
          speed: this.activeVehicle.forwardSpeed,
          extraDist:
            kind === 'bus' || kind === 'truck'
              ? 4.6
              : kind === 'car' || kind === 'police' || kind === 'supercar' || kind === 'jeep'
                ? 2.2
                : kind === 'auto'
                  ? 1.4
                  : kind === 'bike' || kind === 'sportbike'
                    ? 0.9
                    : 0.4,
        };
      } else {
        this.player.update(dt, this.input, this.cameraController.yaw, this.collision);

        const wantsAttack = this.combat.isFullAutoWeapon()
          ? this.input.isAttackHeld()
          : this.input.consumeAttackPressed();
        if (wantsAttack) {
          this.combat.performAttack(
            this.player,
            this.engine.camera,
            this.cameraController,
            this.collision,
            this.npcs,
            this.police,
            this.zombies,
            allWithPolice,
            this.world.stalls,
            this.particles,
            this.audio,
            {
              onCopKilled: () => {
                this.rupees += 75;
                this.awardXp(80);
              },
              onZombieKilled: (isBoss) => {
                this.rupees += isBoss ? 150 : 25;
                this.awardXp(isBoss ? 160 : 35);
              },
            }
          );
        }

        this.traffic.resolvePlayerVsVehicles(
          this.player.position,
          0.42,
          null,
          (vx, vz) => {
            this.player.applyImpactKnockback(vx, vz, 12);
            this.audio.playImpact(0.6);
          }
        );
        this.player.group.position.copy(this.player.position);
      }

      // Hide player mesh in first-person mode so head/shoulders never clip the cockpit camera
      if (this.cameraController.viewMode === 'first') {
        this.player.group.visible = false;
      }

      if (this.player.health <= 0) {
        this.handleBustedOrWasted('wasted');
      }

      // Clear GPS when arriving at waypoint
      if (this.gpsTarget) {
        const dGps = Math.hypot(
          this.player.position.x - this.gpsTarget.pos.x,
          this.player.position.z - this.gpsTarget.pos.z
        );
        if (dGps < 8) {
          this.hud.showBannerToast('GPS Arrived', this.gpsTarget.name, 'Destination reached');
          this.gpsTarget = null;
        }
      }

      this.collectibles.update(elapsed, this.player.position, (label, reward) => {
        this.rupees += reward;
        this.audio.playDiscoveryChime();
        this.hud.showBannerToast(
          'Pearl Collected!',
          `${label} (+₹${reward})`,
          `${this.collectibles.getCollectedCount()} / ${this.collectibles.pearls.length} Old City Pearls • +150 XP`
        );
        this.awardXp(150);
      });

      this.world.roads.updateInteractiveFeatures(
        dt,
        elapsed,
        this.player.position,
        this.activeVehicle,
        () => {
          this.audio.playInteractTone();
          this.hud.showBannerToast('⚡ BOOST PAD', 'Turbo Surge!', 'Hyper speed engaged!');
        },
        () => {
          this.rupees += 150;
          this.audio.playDiscoveryChime();
          this.hud.showBannerToast('Stunt Ring Cleared!', '+₹150 Bonus', '+150 XP');
          this.awardXp(150);
        },
        () => {
          this.combat.grantAllSuperiorArsenal();
          this.player.setEquippedWeapon(this.combat.activeWeapon);
          this.player.armor = 100;
          this.audio.playDiscoveryChime();
          this.hud.showBannerToast('Golden Armory Crate!', 'Superior Weapons Unlocked!', 'AK-47, RPG-7, Shotgun, Lathi & Armor!');
        }
      );

      this.police.update(
        dt,
        this.player.position,
        this.activeVehicle,
        allWithPolice,
        this.collision,
        () => this.handleBustedOrWasted('busted'),
        (dmg) => {
          if (!this.activeVehicle?.isPoliceSuperActive()) {
            this.player.takeDamage(dmg);
            this.audio.playImpact(0.5);
          }
        },
        (prevStars) => {
          const bonus = prevStars * 80;
          this.rupees += bonus;
          this.audio.playDiscoveryChime();
          this.hud.showBannerToast(
            'WANTED CLEARED!',
            `All ${prevStars}★ Forgotten (+₹${bonus})`,
            'Hyderabad Police completely lost your trail! +120 XP'
          );
          this.awardXp(120);
        },
        () => {
          this.rupees += 75;
          this.awardXp(80);
        }
      );

      this.zombies.update(
        dt,
        this.player.position,
        this.activeVehicle,
        allWithPolice,
        this.collision,
        this.particles,
        (dmg) => {
          this.player.takeDamage(dmg);
          this.audio.playImpact(0.55);
        },
        (isBoss, waveUp) => {
          this.rupees += isBoss ? 150 : 25;
          this.awardXp(isBoss ? 160 : 35);
          if (waveUp !== null) {
            this.audio.playDiscoveryChime();
            this.hud.showBannerToast(`☣ ZOMBIE WAVE ${waveUp}`, 'Horde Growing Stronger!', 'Boss Brutes & faster infected incoming!');
          }
        }
      );

      this.missions.update(
        dt,
        elapsed,
        this.player.position,
        (completed) => {
          this.rupees += completed.reward;
          this.progression.streak += 1;
          this.progression.jobsCompleted += 1;
          this.audio.playDiscoveryChime();
          this.hud.showBannerToast(
            'Job Complete!',
            `+₹${completed.reward} Earned`,
            `${completed.title} finished • Streak x${this.progression.getStreakMultiplier().toFixed(2)}`
          );
          this.awardXp(completed.xpReward);
        },
        () => {
          this.progression.streak = 0;
          this.saveProgress();
          this.hud.showBannerToast('Job Expired', 'Time Ran Out', 'Streak reset — try again at the green beacon.');
        }
      );

      this.particles.update(
        dt,
        allWithPolice,
        this.activeVehicle,
        this.input.isKeyDown('Space'),
        Boolean(this.activeVehicle?.isBoosting)
      );

      this.dayNight.update(this.engine.getTimeOfDay(), this.activeVehicle);

      this.cameraController.update(
        dt,
        this.engine.camera,
        this.player.getCameraTarget(this.camTarget),
        this.input,
        this.collision,
        drivingFollow
      );

      this.engine.updateSunTarget(this.player.position);

      this.audio.update(
        dt,
        this.player.isMoving,
        this.player.isRunning,
        this.player.isGrounded,
        this.activeVehicle?.model.kind ?? null,
        this.activeVehicle?.forwardSpeed ?? 0,
        this.input.isKeyDown('Space'),
        this.police.wantedLevel
      );

      this.discovery.update(
        this.player.position,
        this.world.landmarks,
        this.world.interactables,
        (lm) => {
          this.audio.playDiscoveryChime();
          this.hud.showDiscoveryToast(lm);
          this.awardXp(100);
        }
      );

      const nearbyVehicle = this.activeVehicle
        ? null
        : this.traffic.getNearestEnterableVehicle(
            this.player.position,
            null,
            this.police.getEnterableVehicles()
          );

      const districtName =
        this.player.position.y > 12
          ? 'Charminar Upper Balcony (16m)'
          : this.world.getDistrictAt(this.player.position.x, this.player.position.z);

      const bubbles = this.npcs.getScreenSpeechBubbles(
        this.engine.camera,
        this.engine.renderer.domElement.clientWidth,
        this.engine.renderer.domElement.clientHeight
      );

      const rank = this.progression.getRankInfo();
      this.hud.update({
        playerPos: this.player.position,
        cameraYaw: this.cameraController.yaw,
        districtName,
        landmarks: this.world.landmarks,
        currentInteractable: this.discovery.currentInteractable,
        activeVehicle: this.activeVehicle,
        nearbyVehicle,
        speechBubbles: bubbles,
        health: this.player.health,
        stamina: this.player.stamina,
        armor: this.player.armor,
        rupees: this.rupees,
        wantedLevel: this.police.wantedLevel,
        policeEvading: this.police.isEvading,
        policeForgetProgress: this.police.forgetProgress,
        bustProgress: this.police.bustProgress,
        activeMission: this.missions.activeMission,
        nearMissionStart: this.missions.isNearStartBeacon(this.player.position),
        missionBeaconPos: this.missions.beaconGroup.position,
        policePos: this.police.getPrimaryPolicePosition(),
        timeOfDay: this.engine.getTimeOfDay(),
        weatherMode: this.weather.mode,
        viewMode: this.cameraController.viewMode,
        radioOn: this.audio.isRadioOn(),
        activeWeapon: this.combat.activeWeapon,
        weaponSlots: this.combat.slots,
        pearlsFound: this.collectibles.getCollectedCount(),
        totalPearls: this.collectibles.pearls.length,
        gpsTarget: this.gpsTarget,
        rankTitle: rank.title,
        rankLevel: rank.level,
        rankProgressPct: rank.progressPct,
        streakMultiplier: this.progression.getStreakMultiplier(),
        zombieActive: this.zombies.isActive,
        zombieWave: this.zombies.wave,
        zombieKills: this.zombies.kills,
        policeSuperPower: Boolean(this.activeVehicle?.isPoliceSuperActive()),
      });
    }
  }
}

const appRoot = document.getElementById('app');
if (appRoot) {
  new HyderabadGame(appRoot);
}
