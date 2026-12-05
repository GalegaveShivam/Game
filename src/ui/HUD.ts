import * as THREE from 'three';
import type { CameraViewMode } from '../camera/ThirdPersonCamera';
import type { TimeOfDay } from '../core/Engine';
import type { GameState, Interactable, LandmarkInfo } from '../core/Types';
import type { ScreenSpeechBubble } from '../npcs/NpcSystem';
import type { WeaponId, WeaponSlotState } from '../systems/CombatSystem';
import type { ActiveMission } from '../systems/MissionSystem';
import type { WeatherMode } from '../systems/WeatherSystem';
import type { DrivableVehicle } from '../traffic/DrivableVehicle';

export interface HudCallbacks {
  onStartGame: () => void;
  onResumeGame: () => void;
  onPauseGame: () => void;
  onResetPlayer: () => void;
  onToggleMute: () => boolean;
  onCycleTime: () => TimeOfDay;
  onToggleWeather: () => WeatherMode;
  onToggleViewMode: () => CameraViewMode;
  onToggleRadio: () => boolean;
  onSensitivityChange: (scale: number) => void;
  onSelectWeapon: (id: WeaponId) => void;
  onBuyAmmuItem: (item: 'lathi' | 'pistol' | 'shotgun' | 'ak47' | 'rpg' | 'armor') => void;
  onCloseAmmuShop: () => void;
  onPhoneAction: (action: string) => void;
  onClosePhone: () => void;
  onResetSave: () => void;
  onToggleZombieMode: () => boolean;
}

export interface HudUpdateData {
  playerPos: THREE.Vector3;
  cameraYaw: number;
  districtName: string;
  landmarks: LandmarkInfo[];
  currentInteractable: Interactable | null;
  activeVehicle: DrivableVehicle | null;
  nearbyVehicle: DrivableVehicle | null;
  speechBubbles: ScreenSpeechBubble[];
  health: number;
  stamina: number;
  armor: number;
  rupees: number;
  wantedLevel: number;
  policeEvading: boolean;
  policeForgetProgress: number;
  bustProgress: number;
  activeMission: ActiveMission | null;
  nearMissionStart: boolean;
  missionBeaconPos: THREE.Vector3;
  policePos: THREE.Vector3;
  timeOfDay: TimeOfDay;
  weatherMode: WeatherMode;
  viewMode: CameraViewMode;
  radioOn: boolean;
  activeWeapon: WeaponId;
  weaponSlots: Record<WeaponId, WeaponSlotState>;
  pearlsFound: number;
  totalPearls: number;
  gpsTarget: { name: string; pos: THREE.Vector3 } | null;
  rankTitle: string;
  rankLevel: number;
  rankProgressPct: number;
  streakMultiplier: number;
  zombieActive: boolean;
  zombieWave: number;
  zombieKills: number;
  policeSuperPower: boolean;
}

export class HUD {
  private mainMenuEl: HTMLElement;
  private pauseMenuEl: HTMLElement;
  private hudRootEl: HTMLElement;
  private locationNameEl: HTMLElement;
  private coordsEl: HTMLElement;
  private discoveryCountEl: HTMLElement;
  private toastEl: HTMLElement;
  private toastTagEl: HTMLElement;
  private toastTitleEl: HTMLElement;
  private toastDescEl: HTMLElement;
  private interactPromptEl: HTMLElement;
  private interactLabelEl: HTMLElement;
  private vehiclePromptEl: HTMLElement;
  private vehicleLabelEl: HTMLElement;
  private missionPromptEl: HTMLElement;
  private missionPromptLabelEl: HTMLElement;
  private speedoCardEl: HTMLElement;
  private speedoVehicleEl: HTMLElement;
  private speedoValueEl: HTMLElement;
  private modalEl: HTMLElement;
  private modalTitleEl: HTMLElement;
  private modalBodyEl: HTMLElement;
  private checklistEl: HTMLElement;
  private muteBtnHud: HTMLButtonElement;
  private muteBtnPause: HTMLButtonElement;
  private timeBtnHud: HTMLButtonElement;
  private weatherBtnHud: HTMLButtonElement;
  private viewBtnHud: HTMLButtonElement;
  private radioBtnHud: HTMLButtonElement;
  private phoneBtnHud: HTMLButtonElement;
  private zombieBtnHud: HTMLButtonElement;
  private zombieBadgeEl: HTMLElement;
  private speedoHintEl: HTMLElement;
  private minimapCanvas: HTMLCanvasElement;
  private minimapCtx: CanvasRenderingContext2D;
  private speechLayerEl: HTMLElement;
  private walletEl: HTMLElement;
  private starsEl: HTMLElement;
  private healthFillEl: HTMLElement;
  private staminaFillEl: HTMLElement;
  private armorFillEl: HTMLElement;
  private pearlsCountEl: HTMLElement;
  private gpsBannerEl: HTMLElement;
  private rankTitleEl: HTMLElement;
  private streakEl: HTMLElement;
  private xpFillEl: HTMLElement;
  private speedoHealthEl: HTMLElement;
  private missionCardEl: HTMLElement;
  private missionTitleEl: HTMLElement;
  private missionMetaEl: HTMLElement;
  private bustBannerEl: HTMLElement;
  private weaponBarEl: HTMLElement;
  private weaponActiveNameEl: HTMLElement;
  private weaponAmmoEl: HTMLElement;
  private weaponSlotBtns: Record<WeaponId, HTMLButtonElement>;
  private crosshairEl: HTMLElement;
  private ammuModalEl: HTMLElement;
  private ammuBalanceEl: HTMLElement;
  private ammuBuyBtns: Record<'lathi' | 'pistol' | 'shotgun' | 'ak47' | 'rpg' | 'armor', HTMLButtonElement>;
  private phoneModalEl: HTMLElement;

  private toastTimer: number | null = null;

  constructor(root: HTMLElement, callbacks: HudCallbacks) {
    const wrapper = document.createElement('div');
    wrapper.innerHTML = `
      <!-- MAIN MENU -->
      <div id="main-menu" class="overlay-screen">
        <div class="menu-card">
          <div class="menu-crest">Old Hyderabad • GTA Sandbox</div>
          <h1 class="menu-title">Old Hyderabad</h1>
          <p class="menu-subtitle">
            Explore <strong>Charminar</strong>, <strong>Laad Bazaar</strong>, <strong>Mecca Masjid</strong>,
            <strong>Gulzar Houz</strong>, and <strong>Chowmahalla Palace</strong>. Drive autos, cars,
            motorbikes, buses, and cycles—through sunny afternoons or monsoon nights.
          </p>
          <div class="menu-actions">
            <button id="btn-start-game" class="btn btn-primary">Start Game</button>
          </div>
          <div class="controls-grid">
            <div class="control-item"><span class="kbd">WASD</span> Move / Drive</div>
            <div class="control-item"><span class="kbd">Mouse</span> Rotate Camera</div>
            <div class="control-item"><span class="kbd">Q / Click</span> Attack / Fire</div>
            <div class="control-item"><span class="kbd">1 - 6</span> Switch Weapon</div>
            <div class="control-item"><span class="kbd">F</span> Drive / Hijack Police</div>
            <div class="control-item"><span class="kbd">K</span> Zombie Apocalypse</div>
            <div class="control-item"><span class="kbd">M</span> Open Hyd-Phone</div>
            <div class="control-item"><span class="kbd">E</span> Inspect / Ammu-Nation</div>
            <div class="control-item"><span class="kbd">T / V / Z</span> Time / Rain / 1st Cam</div>
          </div>
        </div>
      </div>

      <!-- PAUSE MENU -->
      <div id="pause-menu" class="overlay-screen hidden">
        <div class="menu-card">
          <div class="menu-crest">Game Paused</div>
          <h2 class="menu-title" style="font-size: 28px;">Old Hyderabad</h2>
          <p class="menu-subtitle">Take a breather at the Charminar crossroads.</p>
          <div class="menu-actions">
            <button id="btn-resume-game" class="btn btn-primary">Resume Exploring</button>
            <button id="btn-reset-pos" class="btn btn-secondary">Return to Charminar Plaza</button>
            <button id="btn-mute-pause" class="btn btn-secondary">Sound: On</button>
            <button id="btn-clear-save" class="btn btn-secondary" style="border-color: rgba(255,90,90,0.45); color: #ffb3b3;">Reset Save / New Game</button>
            <label class="slider-row">
              <span>Mouse Sensitivity</span>
              <input id="input-sens" type="range" min="0.5" max="2.0" step="0.1" value="1.0" />
            </label>
          </div>
        </div>
      </div>

      <!-- IN-GAME HUD -->
      <div id="hud-root" class="hud-root hidden">
        <div id="speech-layer" class="speech-layer"></div>

        <div class="location-panel">
          <div class="location-label">Current Location</div>
          <div id="hud-location-name" class="location-name">Charminar Central Plaza</div>
          <div class="location-meta">
            <span id="hud-coords">0m E, 32m S</span>
            <span id="hud-discovery-count">0 / 5 Landmarks</span>
          </div>
        </div>

        <div class="stats-panel">
          <div class="stats-top-row">
            <div id="hud-wallet" class="wallet-badge">₹ 300</div>
            <div id="hud-stars" class="wanted-stars">
              <span class="star-off">★</span><span class="star-off">★</span><span class="star-off">★</span><span class="star-off">★</span><span class="star-off">★</span><span class="star-off">★</span><span class="star-off">★</span>
            </div>
          </div>
          <div class="stat-bar-row">
            <span style="width: 44px;">HP</span>
            <div class="stat-bar-track"><div id="fill-health" class="stat-bar-fill fill-health" style="width: 100%;"></div></div>
          </div>
          <div class="stat-bar-row">
            <span style="width: 44px;">STM</span>
            <div class="stat-bar-track"><div id="fill-stamina" class="stat-bar-fill fill-stamina" style="width: 100%;"></div></div>
          </div>
          <div class="stat-bar-row">
            <span style="width: 44px;">ARM</span>
            <div class="stat-bar-track"><div id="fill-armor" class="stat-bar-fill fill-armor" style="width: 0%;"></div></div>
          </div>
          <div style="display:flex; justify-content:space-between; font-size:11px; color:var(--muted); margin-top:2px;">
            <span id="hud-pearls">Pearls: 0 / 6</span>
            <span id="hud-gps-dist" style="color:#52d1ff;"></span>
          </div>
          <div class="rank-row">
            <span id="hud-rank-title">Lv.1 Naya Musafir</span>
            <span id="hud-streak" style="color:#6be09a;"></span>
          </div>
          <div class="xp-track"><div id="fill-xp" class="xp-fill" style="width: 0%;"></div></div>
        </div>

        <div id="mission-card" class="mission-card hidden">
          <div class="mission-tag">Active Job</div>
          <div id="mission-title" class="mission-title">Auto-Rickshaw Fare</div>
          <div id="mission-meta" class="mission-meta"></div>
        </div>

        <div class="top-right-group">
          <div class="minimap-frame">
            <canvas id="minimap-canvas" class="minimap-canvas" width="176" height="176"></canvas>
            <div class="minimap-compass">N</div>
          </div>
          <div class="hud-buttons">
            <button id="btn-time-hud" class="hud-pill-btn">Day (T)</button>
            <button id="btn-weather-hud" class="hud-pill-btn">Rain (V)</button>
            <button id="btn-view-hud" class="hud-pill-btn">3rd (Z)</button>
          </div>
          <div class="hud-buttons">
            <button id="btn-zombie-hud" class="hud-pill-btn">☠ Zombies (K)</button>
            <button id="btn-phone-hud" class="hud-pill-btn">Phone (M)</button>
            <button id="btn-radio-hud" class="hud-pill-btn">Radio (R)</button>
            <button id="btn-mute-hud" class="hud-pill-btn">Sound</button>
            <button id="btn-pause-hud" class="hud-pill-btn">Pause</button>
          </div>
          <div id="zombie-badge" class="hidden" style="background: rgba(24, 58, 30, 0.9); border: 1px solid #4ade80; border-radius: 8px; padding: 5px 10px; font-size: 11px; font-weight: 700; color: #86efac; text-align: center;">☣ WAVE 1 • 0 KILLS</div>
        </div>

        <div id="discovery-toast" class="discovery-toast">
          <div id="discovery-toast-tag" class="discovery-tag">Landmark Discovered</div>
          <div id="discovery-toast-title" class="discovery-title">Charminar</div>
          <div id="discovery-toast-desc" class="discovery-desc"></div>
        </div>

        <div id="bust-banner" class="bust-banner hidden">Hyderabad Police Closing In! Move!</div>

        <div id="mission-prompt" class="mission-prompt hidden">
          <span class="kbd">G</span>
          <span id="mission-prompt-label">Start Job (₹150–₹180)</span>
        </div>

        <div id="vehicle-prompt" class="vehicle-prompt hidden">
          <span class="kbd">F</span>
          <span id="vehicle-label">Drive Vehicle</span>
        </div>

        <div id="interact-prompt" class="interact-prompt hidden">
          <span class="kbd">E</span>
          <span id="interact-label">Inspect Landmark</span>
        </div>

        <div id="speedometer-card" class="speedometer-card hidden">
          <div id="speedometer-vehicle" class="speedometer-vehicle">Hyderabad Auto-Rickshaw</div>
          <div class="speedometer-value"><span id="speedometer-num">0</span><span class="speedometer-unit">km/h</span> <span id="speedometer-health" style="font-size:11px; color:#6be09a; margin-left:6px;">ENG 100%</span></div>
          <div id="speedometer-hint" class="speedometer-hint"><span class="kbd">Shift</span> Nitro · <span class="kbd">F</span> Exit · <span class="kbd">Space</span> Brake · <span class="kbd">H</span> Horn</div>
        </div>

        <div id="landmark-modal" class="landmark-modal hidden">
          <div class="landmark-modal-header">
            <h3 id="landmark-modal-title">Charminar</h3>
            <button id="btn-close-modal" class="hud-pill-btn">Close</button>
          </div>
          <p id="landmark-modal-body"></p>
        </div>

        <div class="controls-bar">
          <span><span class="kbd">WASD</span> Move/Drive</span>
          <span><span class="kbd">Q/Click</span> Fire</span>
          <span><span class="kbd">1-6</span> Weapon</span>
          <span><span class="kbd">F</span> Vehicle</span>
          <span><span class="kbd">K</span> Zombies</span>
          <span><span class="kbd">M</span> Phone</span>
          <span><span class="kbd">V</span> Rain</span>
          <span><span class="kbd">Z</span> Cam</span>
          <span><span class="kbd">E</span> Interact</span>
        </div>

        <div id="crosshair" class="crosshair hidden"></div>

        <div id="weapon-bar" class="weapon-bar">
          <div class="weapon-active-row">
            <span id="weapon-active-name">Fists</span>
            <span id="weapon-ammo">Melee</span>
          </div>
          <div class="weapon-slots-row">
            <button id="slot-fists" class="weapon-slot-btn owned active">1 Fists</button>
            <button id="slot-lathi" class="weapon-slot-btn">2 Shock</button>
            <button id="slot-pistol" class="weapon-slot-btn">3 9mm</button>
            <button id="slot-shotgun" class="weapon-slot-btn">4 Shot</button>
            <button id="slot-ak47" class="weapon-slot-btn">5 AK47</button>
            <button id="slot-rpg" class="weapon-slot-btn">6 RPG</button>
          </div>
        </div>

        <div id="landmarks-checklist" class="landmarks-checklist">
          <div class="landmarks-checklist-title">Landmarks</div>
          <div id="checklist-items"></div>
        </div>

        <div id="ammunation-modal" class="ammu-modal hidden">
          <div class="ammu-card">
            <div class="ammu-header">
              <div>
                <div class="ammu-title">AMMU-NATION • HYDERABAD</div>
                <div style="font-size: 12px; color: var(--muted);">Deccan Arms, Lathi & Body Armor • Balance: <strong id="ammu-balance" style="color: #6be09a;">₹ 300</strong></div>
              </div>
              <button id="btn-close-ammu" class="hud-pill-btn">Close</button>
            </div>
            <div class="ammu-list">
              <div class="ammu-item">
                <div>
                  <div class="ammu-item-name">Electrified Shock Lathi</div>
                  <div class="ammu-item-desc">Taser-charged long melee staff with heavy blast</div>
                </div>
                <button id="buy-lathi" class="btn btn-primary" style="padding: 8px 14px; font-size: 12.5px;">Buy ₹60</button>
              </div>
              <div class="ammu-item">
                <div>
                  <div class="ammu-item-name">Heavy 9mm Pistol + Ammo</div>
                  <div class="ammu-item-desc">18-round high-velocity tactical sidearm (Press X to reload)</div>
                </div>
                <button id="buy-pistol" class="btn btn-primary" style="padding: 8px 14px; font-size: 12.5px;">Buy ₹120</button>
              </div>
              <div class="ammu-item">
                <div>
                  <div class="ammu-item-name">Combat Riot Shotgun + Shells</div>
                  <div class="ammu-item-desc">8-pellet crowd & vehicle shredder</div>
                </div>
                <button id="buy-shotgun" class="btn btn-primary" style="padding: 8px 14px; font-size: 12.5px;">Buy ₹220</button>
              </div>
              <div class="ammu-item">
                <div>
                  <div class="ammu-item-name">AK-47 Assault Rifle</div>
                  <div class="ammu-item-desc">Full-auto rapid-fire superior rifle (Hold Q / Mouse)</div>
                </div>
                <button id="buy-ak47" class="btn btn-primary" style="padding: 8px 14px; font-size: 12.5px;">Buy ₹300</button>
              </div>
              <div class="ammu-item">
                <div>
                  <div class="ammu-item-name">RPG-7 Rocket Launcher</div>
                  <div class="ammu-item-desc">Explosive blast rockets — launches cars, police & zombies!</div>
                </div>
                <button id="buy-rpg" class="btn btn-primary" style="padding: 8px 14px; font-size: 12.5px;">Buy ₹450</button>
              </div>
              <div class="ammu-item">
                <div>
                  <div class="ammu-item-name">Body Armor Vest</div>
                  <div class="ammu-item-desc">Restores +100 Armor against Police, Zombies & impacts</div>
                </div>
                <button id="buy-armor" class="btn btn-secondary" style="padding: 8px 14px; font-size: 12.5px;">Buy ₹100</button>
              </div>
            </div>
          </div>
        </div>

        <div id="phone-modal" class="phone-modal hidden">
          <div class="phone-header">
            <div class="phone-brand">HYD-PHONE</div>
            <button id="btn-close-phone" class="hud-pill-btn">Close</button>
          </div>
          <div class="phone-section-title">GPS Waypoints</div>
          <div class="phone-grid">
            <button class="phone-btn" data-phone="gps_charminar">Charminar</button>
            <button class="phone-btn" data-phone="gps_laad">Laad Bazaar</button>
            <button class="phone-btn" data-phone="gps_mecca">Mecca Masjid</button>
            <button class="phone-btn" data-phone="gps_chowmahalla">Chowmahalla</button>
            <button class="phone-btn" data-phone="gps_musi">Musi River</button>
            <button class="phone-btn" data-phone="gps_tankbund">Tank Bund</button>
            <button class="phone-btn" data-phone="gps_ameerpet">Ameerpet</button>
            <button class="phone-btn" data-phone="gps_miyapur">Miyapur</button>
            <button class="phone-btn" data-phone="gps_ammu">Ammu-Nation</button>
            <button class="phone-btn" data-phone="gps_stuntpark">Stunt Park</button>
            <button class="phone-btn" data-phone="gps_gulzar">Gulzar Houz</button>
          </div>
          <div class="phone-section-title">Garage & Quick Modes</div>
          <div class="phone-grid">
            <button class="phone-btn" data-phone="toggle_zombie">☣ Zombie Mode</button>
            <button class="phone-btn" data-phone="unlock_arsenal">Full Guns ₹150</button>
            <button class="phone-btn" data-phone="summon_supercar">Supercar ₹90</button>
            <button class="phone-btn" data-phone="summon_jeep">4x4 Jeep ₹60</button>
            <button class="phone-btn" data-phone="summon_sportbike">Superbike ₹50</button>
            <button class="phone-btn" data-phone="summon_auto">Auto ₹40</button>
            <button class="phone-btn" data-phone="start_job">Start Job</button>
            <button class="phone-btn" data-phone="repair_vehicle">Repair ₹50</button>
            <button class="phone-btn" data-phone="clear_wanted">Clear ★ ₹120</button>
            <button class="phone-btn" data-phone="gps_clear">Clear GPS</button>
            <button class="phone-btn" data-phone="toggle_weather">Monsoon Rain</button>
            <button class="phone-btn" data-phone="toggle_time">Day / Night</button>
          </div>
        </div>
      </div>
    `;
    root.appendChild(wrapper);

    this.mainMenuEl = wrapper.querySelector('#main-menu')!;
    this.pauseMenuEl = wrapper.querySelector('#pause-menu')!;
    this.hudRootEl = wrapper.querySelector('#hud-root')!;
    this.locationNameEl = wrapper.querySelector('#hud-location-name')!;
    this.coordsEl = wrapper.querySelector('#hud-coords')!;
    this.discoveryCountEl = wrapper.querySelector('#hud-discovery-count')!;
    this.toastEl = wrapper.querySelector('#discovery-toast')!;
    this.toastTagEl = wrapper.querySelector('#discovery-toast-tag')!;
    this.toastTitleEl = wrapper.querySelector('#discovery-toast-title')!;
    this.toastDescEl = wrapper.querySelector('#discovery-toast-desc')!;
    this.interactPromptEl = wrapper.querySelector('#interact-prompt')!;
    this.interactLabelEl = wrapper.querySelector('#interact-label')!;
    this.vehiclePromptEl = wrapper.querySelector('#vehicle-prompt')!;
    this.vehicleLabelEl = wrapper.querySelector('#vehicle-label')!;
    this.missionPromptEl = wrapper.querySelector('#mission-prompt')!;
    this.missionPromptLabelEl = wrapper.querySelector('#mission-prompt-label')!;
    this.speedoCardEl = wrapper.querySelector('#speedometer-card')!;
    this.speedoVehicleEl = wrapper.querySelector('#speedometer-vehicle')!;
    this.speedoValueEl = wrapper.querySelector('#speedometer-num')!;
    this.modalEl = wrapper.querySelector('#landmark-modal')!;
    this.modalTitleEl = wrapper.querySelector('#landmark-modal-title')!;
    this.modalBodyEl = wrapper.querySelector('#landmark-modal-body')!;
    this.checklistEl = wrapper.querySelector('#checklist-items')!;
    this.muteBtnHud = wrapper.querySelector('#btn-mute-hud')!;
    this.muteBtnPause = wrapper.querySelector('#btn-mute-pause')!;
    this.timeBtnHud = wrapper.querySelector('#btn-time-hud')!;
    this.weatherBtnHud = wrapper.querySelector('#btn-weather-hud')!;
    this.viewBtnHud = wrapper.querySelector('#btn-view-hud')!;
    this.radioBtnHud = wrapper.querySelector('#btn-radio-hud')!;
    this.phoneBtnHud = wrapper.querySelector('#btn-phone-hud')!;
    this.zombieBtnHud = wrapper.querySelector('#btn-zombie-hud')!;
    this.zombieBadgeEl = wrapper.querySelector('#zombie-badge')!;
    this.speedoHintEl = wrapper.querySelector('#speedometer-hint')!;
    this.minimapCanvas = wrapper.querySelector('#minimap-canvas')!;
    this.minimapCtx = this.minimapCanvas.getContext('2d')!;
    this.speechLayerEl = wrapper.querySelector('#speech-layer')!;
    this.walletEl = wrapper.querySelector('#hud-wallet')!;
    this.starsEl = wrapper.querySelector('#hud-stars')!;
    this.healthFillEl = wrapper.querySelector('#fill-health')!;
    this.staminaFillEl = wrapper.querySelector('#fill-stamina')!;
    this.armorFillEl = wrapper.querySelector('#fill-armor')!;
    this.pearlsCountEl = wrapper.querySelector('#hud-pearls')!;
    this.gpsBannerEl = wrapper.querySelector('#hud-gps-dist')!;
    this.rankTitleEl = wrapper.querySelector('#hud-rank-title')!;
    this.streakEl = wrapper.querySelector('#hud-streak')!;
    this.xpFillEl = wrapper.querySelector('#fill-xp')!;
    this.speedoHealthEl = wrapper.querySelector('#speedometer-health')!;
    this.missionCardEl = wrapper.querySelector('#mission-card')!;
    this.missionTitleEl = wrapper.querySelector('#mission-title')!;
    this.missionMetaEl = wrapper.querySelector('#mission-meta')!;
    this.bustBannerEl = wrapper.querySelector('#bust-banner')!;
    this.weaponBarEl = wrapper.querySelector('#weapon-bar')!;
    this.weaponActiveNameEl = wrapper.querySelector('#weapon-active-name')!;
    this.weaponAmmoEl = wrapper.querySelector('#weapon-ammo')!;
    this.crosshairEl = wrapper.querySelector('#crosshair')!;
    this.ammuModalEl = wrapper.querySelector('#ammunation-modal')!;
    this.ammuBalanceEl = wrapper.querySelector('#ammu-balance')!;
    this.phoneModalEl = wrapper.querySelector('#phone-modal')!;

    this.weaponSlotBtns = {
      fists: wrapper.querySelector('#slot-fists')!,
      lathi: wrapper.querySelector('#slot-lathi')!,
      pistol: wrapper.querySelector('#slot-pistol')!,
      shotgun: wrapper.querySelector('#slot-shotgun')!,
      ak47: wrapper.querySelector('#slot-ak47')!,
      rpg: wrapper.querySelector('#slot-rpg')!,
    };
    (Object.keys(this.weaponSlotBtns) as WeaponId[]).forEach((id) => {
      this.weaponSlotBtns[id].addEventListener('click', () => callbacks.onSelectWeapon(id));
    });

    this.ammuBuyBtns = {
      lathi: wrapper.querySelector('#buy-lathi')!,
      pistol: wrapper.querySelector('#buy-pistol')!,
      shotgun: wrapper.querySelector('#buy-shotgun')!,
      ak47: wrapper.querySelector('#buy-ak47')!,
      rpg: wrapper.querySelector('#buy-rpg')!,
      armor: wrapper.querySelector('#buy-armor')!,
    };
    (
      Object.keys(this.ammuBuyBtns) as Array<'lathi' | 'pistol' | 'shotgun' | 'ak47' | 'rpg' | 'armor'>
    ).forEach((item) => {
      this.ammuBuyBtns[item].addEventListener('click', () => callbacks.onBuyAmmuItem(item));
    });
    wrapper.querySelector('#btn-close-ammu')!.addEventListener('click', callbacks.onCloseAmmuShop);

    wrapper.querySelector('#btn-start-game')!.addEventListener('click', callbacks.onStartGame);
    wrapper.querySelector('#btn-resume-game')!.addEventListener('click', callbacks.onResumeGame);
    wrapper.querySelector('#btn-pause-hud')!.addEventListener('click', callbacks.onPauseGame);
    wrapper.querySelector('#btn-reset-pos')!.addEventListener('click', callbacks.onResetPlayer);
    wrapper.querySelector('#btn-clear-save')!.addEventListener('click', callbacks.onResetSave);
    wrapper.querySelector('#btn-close-modal')!.addEventListener('click', () => this.hideModal());

    const sensInput = wrapper.querySelector('#input-sens') as HTMLInputElement;
    sensInput.addEventListener('input', () => {
      callbacks.onSensitivityChange(Number(sensInput.value));
    });

    this.timeBtnHud.addEventListener('click', () => {
      const mode = callbacks.onCycleTime();
      this.updateTimeButton(mode);
    });

    this.weatherBtnHud.addEventListener('click', () => {
      callbacks.onToggleWeather();
    });

    this.viewBtnHud.addEventListener('click', () => {
      callbacks.onToggleViewMode();
    });

    this.phoneBtnHud.addEventListener('click', () => {
      if (this.isPhoneOpen()) this.hidePhone();
      else this.showPhone();
    });
    this.zombieBtnHud.addEventListener('click', () => {
      callbacks.onToggleZombieMode();
    });
    wrapper.querySelector('#btn-close-phone')!.addEventListener('click', callbacks.onClosePhone);
    wrapper.querySelectorAll('[data-phone]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = (btn as HTMLElement).dataset.phone;
        if (action) callbacks.onPhoneAction(action);
      });
    });

    this.radioBtnHud.addEventListener('click', () => {
      const on = callbacks.onToggleRadio();
      this.radioBtnHud.textContent = `Radio: ${on ? 'On' : 'Off'} (R)`;
    });

    const handleMute = () => {
      const muted = callbacks.onToggleMute();
      this.muteBtnHud.textContent = muted ? 'Muted' : 'Sound';
      this.muteBtnPause.textContent = `Sound: ${muted ? 'Off' : 'On'}`;
    };
    this.muteBtnHud.addEventListener('click', handleMute);
    this.muteBtnPause.addEventListener('click', handleMute);
  }

  public updateTimeButton(mode: TimeOfDay): void {
    const label = mode === 'day' ? 'Day' : mode === 'sunset' ? 'Sunset' : 'Night';
    this.timeBtnHud.textContent = `${label} (T)`;
  }

  public setState(state: GameState): void {
    this.mainMenuEl.classList.toggle('hidden', state !== 'menu');
    this.pauseMenuEl.classList.toggle('hidden', state !== 'paused');
    this.hudRootEl.classList.toggle('hidden', state === 'menu');
    if (state !== 'playing') {
      this.hideModal();
      this.hideAmmuShop();
      this.hidePhone();
    }
  }

  public showBannerToast(tag: string, title: string, desc: string): void {
    this.toastTagEl.textContent = tag;
    this.toastTitleEl.textContent = title;
    this.toastDescEl.textContent = desc;
    this.toastEl.classList.add('visible');

    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
    }
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('visible');
    }, 4200);
  }

  public showDiscoveryToast(landmark: LandmarkInfo): void {
    this.showBannerToast('Landmark Discovered', landmark.name, landmark.description);
  }

  public showModal(title: string, body: string): void {
    this.modalTitleEl.textContent = title;
    this.modalBodyEl.textContent = body;
    this.modalEl.classList.remove('hidden');
  }

  public hideModal(): void {
    this.modalEl.classList.add('hidden');
  }

  public isModalVisible(): boolean {
    return !this.modalEl.classList.contains('hidden');
  }

  public showAmmuShop(rupees: number, slots: Record<WeaponId, WeaponSlotState>): void {
    this.refreshAmmuShop(rupees, slots);
    this.ammuModalEl.classList.remove('hidden');
  }

  public hideAmmuShop(): void {
    this.ammuModalEl.classList.add('hidden');
  }

  public isAmmuShopOpen(): boolean {
    return !this.ammuModalEl.classList.contains('hidden');
  }

  public showPhone(): void {
    this.phoneModalEl.classList.remove('hidden');
  }

  public hidePhone(): void {
    this.phoneModalEl.classList.add('hidden');
  }

  public isPhoneOpen(): boolean {
    return !this.phoneModalEl.classList.contains('hidden');
  }

  public refreshAmmuShop(rupees: number, slots: Record<WeaponId, WeaponSlotState>): void {
    this.ammuBalanceEl.textContent = `₹ ${rupees}`;
    this.ammuBuyBtns.lathi.textContent = slots.lathi.owned ? 'Owned' : 'Buy ₹60';
    this.ammuBuyBtns.pistol.textContent = slots.pistol.owned ? 'Ammo ₹40' : 'Buy ₹120';
    this.ammuBuyBtns.shotgun.textContent = slots.shotgun.owned ? 'Shells ₹60' : 'Buy ₹220';
    this.ammuBuyBtns.ak47.textContent = slots.ak47.owned ? 'Ammo ₹70' : 'Buy ₹300';
    this.ammuBuyBtns.rpg.textContent = slots.rpg.owned ? 'Rockets ₹100' : 'Buy ₹450';
    this.ammuBuyBtns.armor.textContent = 'Buy ₹100';
  }

  public update(data: HudUpdateData): void {
    const {
      playerPos,
      cameraYaw,
      districtName,
      landmarks,
      currentInteractable,
      activeVehicle,
      nearbyVehicle,
      speechBubbles,
      health,
      stamina,
      armor,
      rupees,
      wantedLevel,
      policeEvading,
      policeForgetProgress,
      bustProgress,
      activeMission,
      nearMissionStart,
      missionBeaconPos,
      policePos,
      timeOfDay,
      weatherMode,
      viewMode,
      radioOn,
      activeWeapon,
      weaponSlots,
      pearlsFound,
      totalPearls,
      gpsTarget,
      rankTitle,
      rankLevel,
      rankProgressPct,
      streakMultiplier,
      zombieActive,
      zombieWave,
      zombieKills,
      policeSuperPower,
    } = data;

    this.zombieBtnHud.textContent = zombieActive ? '☣ Zombies: ON' : '☠ Zombies (K)';
    this.zombieBadgeEl.classList.toggle('hidden', !zombieActive);
    if (zombieActive) {
      this.zombieBadgeEl.textContent = `☣ WAVE ${zombieWave} • ${zombieKills} KILLS`;
    }

    this.locationNameEl.textContent = districtName;
    const ew = `${Math.abs(Math.round(playerPos.x))}m ${playerPos.x >= 0 ? 'E' : 'W'}`;
    const ns = `${Math.abs(Math.round(playerPos.z))}m ${playerPos.z >= 0 ? 'S' : 'N'}`;
    this.coordsEl.textContent = `${ew}, ${ns}`;

    const discoveredCount = landmarks.filter((l) => l.discovered).length;
    this.discoveryCountEl.textContent = `${discoveredCount} / ${landmarks.length} Landmarks`;

    this.walletEl.textContent = `₹ ${rupees}`;
    this.healthFillEl.style.width = `${Math.max(0, Math.min(100, health))}%`;
    this.staminaFillEl.style.width = `${Math.max(0, Math.min(100, stamina))}%`;
    this.armorFillEl.style.width = `${Math.max(0, Math.min(100, armor))}%`;
    this.pearlsCountEl.textContent = `Pearls: ${pearlsFound} / ${totalPearls}`;
    this.rankTitleEl.textContent = `Lv.${rankLevel} ${rankTitle}`;
    this.streakEl.textContent = streakMultiplier > 1 ? `Streak x${streakMultiplier.toFixed(2)}` : '';
    this.xpFillEl.style.width = `${Math.max(0, Math.min(100, rankProgressPct))}%`;
    if (gpsTarget) {
      const dist = Math.round(Math.hypot(playerPos.x - gpsTarget.pos.x, playerPos.z - gpsTarget.pos.z));
      this.gpsBannerEl.textContent = `GPS: ${dist}m`;
    } else {
      this.gpsBannerEl.textContent = '';
    }
    this.starsEl.innerHTML = [1, 2, 3, 4, 5, 6, 7]
      .map(
        (s) =>
          `<span class="${
            s <= wantedLevel ? (policeEvading ? 'star-on star-evading' : 'star-on') : 'star-off'
          }">★</span>`
      )
      .join('');

    this.weatherBtnHud.textContent = weatherMode === 'rain' ? 'Rain: On (V)' : 'Rain (V)';
    this.viewBtnHud.textContent = viewMode === 'first' ? '1st (Z)' : '3rd (Z)';

    const activeSlot = weaponSlots[activeWeapon];
    this.weaponBarEl.classList.toggle('hidden', Boolean(activeVehicle));
    this.weaponActiveNameEl.textContent = activeSlot.name;
    this.weaponAmmoEl.textContent =
      activeSlot.magSize > 0 ? `${activeSlot.mag} / ${activeSlot.reserve}` : 'Melee';
    this.crosshairEl.classList.toggle(
      'hidden',
      Boolean(activeVehicle) ||
        (activeWeapon !== 'pistol' &&
          activeWeapon !== 'shotgun' &&
          activeWeapon !== 'ak47' &&
          activeWeapon !== 'rpg')
    );
    (Object.keys(this.weaponSlotBtns) as WeaponId[]).forEach((id) => {
      const btn = this.weaponSlotBtns[id];
      btn.classList.toggle('owned', weaponSlots[id].owned);
      btn.classList.toggle('active', id === activeWeapon);
    });

    this.bustBannerEl.classList.toggle('hidden', bustProgress <= 0.08 && !(wantedLevel > 0 && policeEvading));
    if (bustProgress > 0.08) {
      this.bustBannerEl.style.background = 'rgba(145, 24, 24, 0.92)';
      this.bustBannerEl.style.borderColor = '#ff7a7a';
      this.bustBannerEl.textContent = `Police Closing In! ${Math.round(bustProgress * 100)}%`;
    } else if (wantedLevel > 0 && policeEvading) {
      this.bustBannerEl.style.background = 'rgba(22, 48, 86, 0.9)';
      this.bustBannerEl.style.borderColor = '#60a5fa';
      this.bustBannerEl.textContent = `Out of Sight — Police Forgetting (${Math.round(policeForgetProgress * 100)}%)`;
    }

    this.updateTimeButton(timeOfDay);
    this.radioBtnHud.textContent = radioOn ? 'Radio: On' : 'Radio (R)';

    if (activeMission) {
      this.missionCardEl.classList.remove('hidden');
      this.missionTitleEl.textContent = `${activeMission.title} → ${activeMission.targetName}`;
      this.missionMetaEl.innerHTML = `<span>Reward: ₹${activeMission.reward}</span><span>${Math.ceil(activeMission.timeLeft)}s</span>`;
      this.missionPromptEl.classList.add('hidden');
    } else {
      this.missionCardEl.classList.add('hidden');
      if (nearMissionStart || activeVehicle?.model.kind === 'auto') {
        this.missionPromptEl.classList.remove('hidden');
        this.missionPromptLabelEl.textContent =
          activeVehicle?.model.kind === 'auto'
            ? 'Start Auto-Rickshaw Fare (+₹150)'
            : 'Start Street Job (+₹150–₹180)';
      } else {
        this.missionPromptEl.classList.add('hidden');
      }
    }

    if (currentInteractable) {
      this.interactPromptEl.classList.remove('hidden');
      this.interactLabelEl.textContent = currentInteractable.label;
    } else {
      this.interactPromptEl.classList.add('hidden');
    }

    if (activeVehicle) {
      this.vehiclePromptEl.classList.add('hidden');
      this.speedoCardEl.classList.remove('hidden');
      this.speedoVehicleEl.textContent = activeVehicle.model.displayName;
      const kmh = Math.round(Math.abs(activeVehicle.forwardSpeed) * 3.6);
      this.speedoValueEl.textContent = String(kmh);
      const eng = Math.round(activeVehicle.health);
      this.speedoHealthEl.textContent = eng <= 20 ? `DAMAGED ${eng}%` : `ENG ${eng}%`;
      this.speedoHealthEl.style.color = eng <= 20 ? '#ff6454' : eng <= 45 ? '#ffd15c' : '#6be09a';
      if (policeSuperPower) {
        this.speedoVehicleEl.textContent = `⚡ ${activeVehicle.model.displayName} (SUPERPOWER)`;
        this.speedoVehicleEl.style.color = '#38bdf8';
        this.speedoHintEl.innerHTML =
          '<span class="kbd">Q/H</span> EMP Blast · <span class="kbd">Shift</span> Hyper Nitro · Ram Immune!';
      } else {
        this.speedoVehicleEl.style.color = '';
        this.speedoHintEl.innerHTML =
          '<span class="kbd">Shift</span> Nitro · <span class="kbd">F</span> Exit · <span class="kbd">Space</span> Brake · <span class="kbd">H</span> Horn';
      }
    } else {
      this.speedoCardEl.classList.add('hidden');
      if (nearbyVehicle) {
        this.vehiclePromptEl.classList.remove('hidden');
        this.vehicleLabelEl.textContent = `Drive ${nearbyVehicle.model.displayName}`;
      } else {
        this.vehiclePromptEl.classList.add('hidden');
      }
    }

    this.renderSpeechBubbles(speechBubbles);
    this.renderChecklist(landmarks);
    this.renderMinimap(
      playerPos,
      cameraYaw,
      landmarks,
      missionBeaconPos,
      Boolean(activeMission),
      wantedLevel > 0 ? policePos : null,
      gpsTarget?.pos ?? null
    );
  }

  private renderSpeechBubbles(bubbles: ScreenSpeechBubble[]): void {
    const html = bubbles
      .map(
        (b) =>
          `<div class="npc-bubble" style="left:${Math.round(b.x)}px;top:${Math.round(b.y)}px;">${b.text}</div>`
      )
      .join('');
    if (this.speechLayerEl.innerHTML !== html) {
      this.speechLayerEl.innerHTML = html;
    }
  }

  private renderChecklist(landmarks: LandmarkInfo[]): void {
    const html = landmarks
      .map(
        (lm) => `
        <div class="landmark-row ${lm.discovered ? 'found' : ''}">
          <span class="landmark-dot"></span>
          <span>${lm.name}</span>
        </div>`
      )
      .join('');
    if (this.checklistEl.innerHTML !== html) {
      this.checklistEl.innerHTML = html;
    }
  }

  private renderMinimap(
    playerPos: THREE.Vector3,
    cameraYaw: number,
    landmarks: LandmarkInfo[],
    missionPos: THREE.Vector3,
    hasActiveMission: boolean,
    policePos: THREE.Vector3 | null,
    gpsPos: THREE.Vector3 | null
  ): void {
    const ctx = this.minimapCtx;
    const size = 176;
    const half = size * 0.5;
    const scale = 0.48;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#15120f';
    ctx.fillRect(0, 0, size, size);

    const toMapX = (wx: number) => half + (wx - playerPos.x) * scale;
    const toMapY = (wz: number) => half + (wz - playerPos.z) * scale;

    ctx.fillStyle = '#363638';
    ctx.fillRect(toMapX(-8), toMapY(-615), 16 * scale, 825 * scale);
    ctx.fillRect(toMapX(-235), toMapY(-8), 495 * scale, 16 * scale);
    ctx.fillRect(toMapX(-70), toMapY(-145), 263 * scale, 14 * scale);
    // East Outer Ring Boulevard, South Outer Loop & Stunt Park
    ctx.fillRect(toMapX(177), toMapY(-146), 16 * scale, 352 * scale);
    ctx.fillRect(toMapX(-110), toMapY(188), 303 * scale, 16 * scale);
    ctx.fillRect(toMapX(116), toMapY(25), 60 * scale, 166 * scale);

    // NH-65 Metro Corridor diagonal road to Miyapur
    ctx.beginPath();
    ctx.moveTo(toMapX(0), toMapY(-610));
    ctx.lineTo(toMapX(-1400), toMapY(-2120));
    ctx.lineWidth = 24 * scale;
    ctx.strokeStyle = '#363638';
    ctx.stroke();

    // Musi River & Hussain Sagar Lake
    ctx.fillStyle = '#256c78';
    ctx.fillRect(toMapX(-380), toMapY(-379), 760 * scale, 68 * scale);
    ctx.beginPath();
    ctx.arc(toMapX(-105), toMapY(-935), 145 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#5c4d3b';
    ctx.fillRect(toMapX(-25), toMapY(-25), 50 * scale, 50 * scale);

    ctx.fillStyle = '#365852';
    ctx.fillRect(toMapX(-124), toMapY(36), 86 * scale, 56 * scale);

    ctx.fillStyle = '#6c382c';
    ctx.fillRect(toMapX(-168), toMapY(-11), 138 * scale, 22 * scale);

    ctx.fillStyle = '#6b5c2b';
    ctx.fillRect(toMapX(-232), toMapY(-32), 61 * scale, 64 * scale);

    ctx.beginPath();
    ctx.arc(toMapX(0), toMapY(-138), 11 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#2d6878';
    ctx.fill();

    for (const lm of landmarks) {
      const mx = toMapX(lm.position.x);
      const my = toMapY(lm.position.z);
      ctx.beginPath();
      ctx.arc(mx, my, lm.discovered ? 4.2 : 3.2, 0, Math.PI * 2);
      ctx.fillStyle = lm.discovered ? lm.color : 'rgba(255,255,255,0.45)';
      ctx.fill();
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(toMapX(missionPos.x), toMapY(missionPos.z), hasActiveMission ? 5.5 : 4.2, 0, Math.PI * 2);
    ctx.fillStyle = hasActiveMission ? '#ffd15c' : '#4de39d';
    ctx.fill();
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = '#ff5242';
    ctx.fillRect(toMapX(35) - 3.5, toMapY(-12.2) - 3.5, 7, 7);

    if (gpsPos) {
      ctx.beginPath();
      ctx.setLineDash([4, 4]);
      ctx.moveTo(half, half);
      ctx.lineTo(toMapX(gpsPos.x), toMapY(gpsPos.z));
      ctx.strokeStyle = '#52d1ff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(toMapX(gpsPos.x), toMapY(gpsPos.z), 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#52d1ff';
      ctx.fill();
    }

    if (policePos) {
      ctx.beginPath();
      ctx.arc(toMapX(policePos.x), toMapY(policePos.z), 4.8, 0, Math.PI * 2);
      ctx.fillStyle = Math.floor(Date.now() / 220) % 2 === 0 ? '#ff3b3b' : '#3b8bff';
      ctx.fill();
    }

    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-cameraYaw);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-14, -26);
    ctx.lineTo(14, -26);
    ctx.closePath();
    ctx.fillStyle = 'rgba(230, 184, 92, 0.22)';
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(half, half, 4.6, 0, Math.PI * 2);
    ctx.fillStyle = '#f5d896';
    ctx.fill();
    ctx.strokeStyle = '#14110f';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
}
