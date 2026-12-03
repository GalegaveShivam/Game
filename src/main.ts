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

    this.input = new InputManager(this.engine.renderer.domElement, () => {
      if (this.state === 'playing') {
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
    for (const id of ['lathi', 'pistol', 'shotgun'] as const) {
      this.combat.slots[id].owned = false;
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

  private handlePhoneAction(action: string): void {
    this.audio.playInteractTone();
    const gpsMap: Record<string, { name: string; pos: THREE.Vector3 }> = {
      gps_charminar: { name: 'Charminar', pos: new THREE.Vector3(0, 0, 0) },
      gps_laad: { name: 'Laad Bazaar', pos: new THREE.Vector3(-56, 0, 0) },
      gps_mecca: { name: 'Mecca Masjid', pos: new THREE.Vector3(-68, 0, 64) },
      gps_gulzar: { name: 'Gulzar Houz', pos: new THREE.Vector3(0, 0, -138) },
      gps_chowmahalla: { name: 'Chowmahalla Palace', pos: new THREE.Vector3(-198, 0, 0) },
      gps_ammu: { name: 'Ammu-Nation', pos: new THREE.Vector3(35, 0, -12.2) },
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

    if (action === 'summon_auto' || action === 'summon_bike') {
      if (this.rupees < 40) {
        this.hud.showBannerToast('Hyd-Phone', 'Need ₹40', 'Complete a Fare or Biryani job first.');
        return;
      }
      this.rupees -= 40;
      const kind = action === 'summon_auto' ? 'auto' : 'bike';
      this.traffic.summonRideNear(this.player.position, kind);
      this.hud.showBannerToast(
        'Ride Delivered',
        kind === 'auto' ? 'Auto-Rickshaw Arrived' : 'Motorbike Arrived',
        'Press F nearby to drive!'
      );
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
      this.police.reportOffense(m.wantedRisk);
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
      this.traffic.releaseVehicle(this.activeVehicle);
      this.activeVehicle = null;
    }
    if (this.hud.isAmmuShopOpen()) {
      this.hud.hideAmmuShop();
    }
    if (this.hud.isPhoneOpen()) {
      this.hud.hidePhone();
    }
    this.police.clearWanted();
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

  private handleBuyAmmuItem(item: 'lathi' | 'pistol' | 'shotgun' | 'armor'): void {
    if (item === 'armor') {
      if (this.rupees < 120) {
        this.hud.showBannerToast('Ammu-Nation', 'Need ₹120', 'Earn Rupees from Auto Fare or Biryani Delivery!');
        return;
      }
      this.rupees -= 120;
      this.player.armor = 100;
      this.audio.playDiscoveryChime();
      this.hud.refreshAmmuShop(this.rupees, this.combat.slots);
      return;
    }

    const slot = this.combat.slots[item];
    const cost =
      item === 'lathi'
        ? slot.owned
          ? 0
          : 80
        : item === 'pistol'
          ? slot.owned
            ? 40
            : 200
          : slot.owned
            ? 60
            : 380;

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
      this.traffic.releaseVehicle(this.activeVehicle);
      this.activeVehicle = null;
    }
    this.police.clearWanted();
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
    const allWithPolice = [...this.traffic.allVehicles, this.police.getPoliceVehicle()];

    this.world.update(dt, elapsed, this.collision, allWithPolice);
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
          this.police.reportOffense(36);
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
      this.combat.update(dt);

      // Weapon selection [1..4] and Reload [X]
      if (this.input.consumeJustPressed('Digit1')) this.selectWeapon('fists');
      if (this.input.consumeJustPressed('Digit2')) this.selectWeapon('lathi');
      if (this.input.consumeJustPressed('Digit3')) this.selectWeapon('pistol');
      if (this.input.consumeJustPressed('Digit4')) this.selectWeapon('shotgun');
      if (this.input.consumeJustPressed('KeyX')) {
        if (this.combat.startReload()) {
          this.audio.playInteractTone();
        }
      }

      // Time [T], Weather [V], Camera View [Z], Radio [R], Hyd-Phone [M]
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
      if (this.input.consumeJustPressed('KeyM')) {
        if (this.hud.isPhoneOpen()) {
          this.hud.hidePhone();
        } else {
          this.input.releasePointerLock();
          this.hud.showPhone();
        }
      }

      // Enter / Exit Vehicle [F]
      if (this.input.consumeJustPressed('KeyF')) {
        if (this.activeVehicle) {
          const exitPos = this.activeVehicle.getExitPosition(this.collision);
          const heading = this.activeVehicle.heading;
          this.traffic.releaseVehicle(this.activeVehicle);
          this.activeVehicle = null;
          this.player.exitVehicleAt(exitPos, heading);
          this.audio.playInteractTone();
        } else {
          const nearby = this.traffic.getNearestEnterableVehicle(this.player.position);
          if (nearby) {
            this.traffic.claimVehicle(nearby);
            this.activeVehicle = nearby;
            this.cameraController.yaw = nearby.heading + Math.PI;
            this.audio.playInteractTone();
          }
        }
      }

      if (this.activeVehicle && this.input.consumeJustPressed('KeyH')) {
        this.audio.playHorn(this.activeVehicle.model.kind);
        this.npcs.notifyHorn(this.activeVehicle.position);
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
            if (strength > 0.55) {
              this.police.reportOffense(18);
            }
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

        const kind = this.activeVehicle.model.kind;
        drivingFollow = {
          heading: this.activeVehicle.heading,
          speed: this.activeVehicle.forwardSpeed,
          extraDist:
            kind === 'bus'
              ? 4.6
              : kind === 'car'
                ? 2.2
                : kind === 'auto'
                  ? 1.4
                  : kind === 'bike'
                    ? 0.9
                    : 0.4,
        };
      } else {
        this.player.update(dt, this.input, this.cameraController.yaw, this.collision);

        if (
          !this.hud.isAmmuShopOpen() &&
          !this.hud.isModalVisible() &&
          !this.hud.isPhoneOpen() &&
          this.input.consumeAttackPressed()
        ) {
          this.combat.performAttack(
            this.player,
            this.cameraController.yaw,
            this.npcs,
            this.police,
            allWithPolice,
            this.world.stalls,
            this.particles,
            this.audio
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

      this.police.update(
        dt,
        this.player.position,
        this.activeVehicle,
        this.collision,
        () => this.handleBustedOrWasted('busted'),
        (dmg) => {
          this.player.takeDamage(dmg);
          this.audio.playImpact(0.5);
        },
        (prevStars) => {
          const bonus = prevStars * 75;
          this.rupees += bonus;
          this.audio.playDiscoveryChime();
          this.hud.showBannerToast(
            'Police Evaded!',
            `+₹${bonus} Escape Bonus`,
            `Cleared ${prevStars}★ Wanted Heat • +120 XP`
          );
          this.awardXp(120);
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

      if (this.input.consumeJustPressed('KeyE')) {
        if (this.hud.isAmmuShopOpen()) {
          this.closeAmmuShop();
        } else if (this.hud.isModalVisible()) {
          this.hud.hideModal();
        } else if (this.discovery.currentInteractable) {
          this.discovery.currentInteractable.onInteract();
        }
      }

      const nearbyVehicle = this.activeVehicle
        ? null
        : this.traffic.getNearestEnterableVehicle(this.player.position);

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
        bustProgress: this.police.bustProgress,
        activeMission: this.missions.activeMission,
        nearMissionStart: this.missions.isNearStartBeacon(this.player.position),
        missionBeaconPos: this.missions.beaconGroup.position,
        policePos: this.police.getPoliceVehicle().position,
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
      });
    }
  }
}

const appRoot = document.getElementById('app');
if (appRoot) {
  new HyderabadGame(appRoot);
}
