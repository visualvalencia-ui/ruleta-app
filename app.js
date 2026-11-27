/* =========================================================
   EMBEDDED PAHO MQTT WEBSOCKET CLIENT (ZERO EXTERNAL DEPENDENCY)
   ========================================================= */
/*******************************************************************************
 * Copyright (c) 2013, 2014 IBM Corp.
 *
 * All rights reserved. This program and the accompanying materials
 * are made available under the terms of the Eclipse Public License v1.0
 * and Eclipse Distribution License v1.0 which accompany this distribution. 
 *
 * The Eclipse Public License is available at 
 *    http://www.eclipse.org/legal/epl-v10.html
 * and the Eclipse Distribution License is available at 
 *   http://www.eclipse.org/org/documents/edl-v10.php.
 *
 *******************************************************************************/

// Remote/TV sync disabled in v84 (offline-only, privacy).
function createOfflineClient(id) {
  return { clientId: id, connect() {}, subscribe() {}, send() {}, disconnect() {}, isConnected() { return false; } };
}
function cleanName(v, fb) {
  const t = String(v == null ? '' : v).replace(/[<>"'&`]/g, '').trim().slice(0, 24);
  return t || fb;
}
function escapeHtml(str) {
  return String(str == null ? '' : str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function drawRoundRect(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === 'function') { ctx.roundRect(x, y, w, h, r); return; }
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function loadCustomDaresSafe(defaults) {
  try {
    const raw = localStorage.getItem('ruleta_dares_v9');
    if (!raw) return JSON.parse(JSON.stringify(defaults));
    const obj = JSON.parse(raw);
    const ok = obj && typeof obj === 'object' && [1, 2, 3, 4].every(k => Array.isArray(obj[k]) && obj[k].every(t => typeof t === 'string'));
    return ok ? obj : JSON.parse(JSON.stringify(defaults));
  } catch (e) { return JSON.parse(JSON.stringify(defaults)); }
}


/* =========================================================
   MULTIPLAYER ENGINE & REALTIME STATE (v36)
   ========================================================= */
const mp = window.mp = {
  active: false,
  role: 'host', // 'host' or 'guest'
  room: '',
  topic: '',
  client: null,
  clientId: 'cli_' + Math.random().toString(36).substring(2, 9),
  connected: false,
  peerConnected: false,
  lastChallenge: null
};

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let res = '';
  for (let i = 0; i < 4; i++) {
    res += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return res;
}

function getShareUrl(roomCode) {
  const origin = window.location.origin;
  const path = window.location.pathname;
  return origin + path + '?sala=' + roomCode;
}

function updateMultiplayerStatusBar() {
  const bar = document.getElementById('multiplayer-status-bar');
  const text = document.getElementById('multiplayer-status-text');
  const floatBar = document.getElementById('reactions-float-bar');
  if (!bar) return;

  if (mp.active) {
    bar.style.display = 'block';
    bar.classList.toggle('disconnected', !mp.connected);
    if (floatBar) floatBar.style.display = ['screen-wheel', 'screen-remote', 'screen-timer', 'screen-dare'].includes(state.currentScreen) ? 'flex' : 'none';
    const otherName = mp.role === 'host' ? state.p2 : state.p1;
    const myName = mp.role === 'host' ? state.p1 : state.p2;

    if (!mp.connected) {
      text.innerHTML = 'Reconectando · Sala ' + mp.room + '...';
    } else if (mp.peerConnected) {
      text.innerHTML = 'En vivo · Sala ' + mp.room + ' · ' + myName + ' &amp; ' + otherName;
    } else {
      text.innerHTML = 'Sala ' + mp.room + ' · Esperando a ' + otherName + '...';
    }
  } else {
    bar.style.display = 'none';
    if (floatBar) floatBar.style.display = 'none';
  }
}


function triggerConfetti() {
  const colors = ['#FB3B5E', '#FFFFFF', '#FF8DA1', '#C82348', '#22C58B'];
  for (let i = 0; i < 35; i++) {
    const p = document.createElement('div');
    p.style.position = 'fixed';
    p.style.zIndex = '99999';
    p.style.pointerEvents = 'none';
    p.style.width = (Math.random() * 8 + 6) + 'px';
    p.style.height = (Math.random() * 12 + 6) + 'px';
    p.style.background = colors[Math.floor(Math.random() * colors.length)];
    p.style.left = (Math.random() * 100) + 'vw';
    p.style.top = '-20px';
    p.style.borderRadius = '3px';
    p.style.transform = 'rotate(' + (Math.random() * 360) + 'deg)';
    p.style.opacity = '1';
    p.style.transition = 'all ' + (Math.random() * 1.5 + 1.2) + 's cubic-bezier(0.25, 1, 0.5, 1)';
    document.body.appendChild(p);

    requestAnimationFrame(() => {
      p.style.top = (Math.random() * 80 + 20) + 'vh';
      p.style.left = (parseFloat(p.style.left) + (Math.random() - 0.5) * 40) + 'vw';
      p.style.transform = 'rotate(' + (Math.random() * 720) + 'deg) scale(0.6)';
      p.style.opacity = '0';
    });

    setTimeout(() => { if (p.parentNode) p.remove(); }, 2500);
  }
}

function spawnFloatingEmoji(emoji) {
  for (let i = 0; i < 4; i++) {
    const el = document.createElement('div');
    el.className = 'floating-emoji-item';
    el.innerText = emoji;
    const startX = Math.random() * (window.innerWidth - 60) + 20;
    const drift = (Math.random() - 0.5) * 80;
    el.style.left = startX + 'px';
    el.style.setProperty('--rnd-x', drift + 'px');
    el.style.animationDelay = (i * 120) + 'ms';
    document.body.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.remove(); }, 2000);
  }
}

function initMultiplayer(roomCode, role, onConnectCallback) {
  mp.active = true;
  mp.role = role;
  mp.room = roomCode.toUpperCase();
  mp.topic = 'rulet/room_' + mp.room;
  state.gameMode = 'async'; // Remote mode identifier
  updateMultiplayerStatusBar();

  try {
    const client = createOfflineClient(mp.clientId);
    mp.client = client;

    client.onConnectionLost = (responseObject) => {
      mp.connected = false;
      updateMultiplayerStatusBar();
      if (responseObject.errorCode !== 0) {
        setTimeout(() => {
          if (mp.active) initMultiplayer(mp.room, mp.role);
        }, 2000);
      }
    };

    client.onMessageArrived = (message) => {
      try {
        const data = JSON.parse(message.payloadString);
        if (data.senderId === mp.clientId) return;
        handleMultiplayerMessage(data);
      } catch (err) {}
    };

    client.connect({
      useSSL: true,
      keepAliveInterval: 30,
      cleanSession: true,
      onSuccess: () => {
        mp.connected = true;
        updateMultiplayerStatusBar();
        client.subscribe(mp.topic, {
          onSuccess: () => {
            if (typeof onConnectCallback === 'function') onConnectCallback();
          }
        });
      },
      onFailure: () => {
        mp.connected = false;
        updateMultiplayerStatusBar();
        setTimeout(() => {
          if (mp.active) initMultiplayer(mp.room, mp.role);
        }, 3000);
      }
    });
  } catch (e) {
    console.error("MQTT init failed:", e);
  }
}

function sendMultiplayerMessage(data) {
  if (!mp.client || !mp.connected) return;
  try {
    data.senderId = mp.clientId;
    data.senderRole = mp.role;
    const msg = { payloadString: JSON.stringify(data) };
    msg.destinationName = mp.topic;
    mp.client.send(msg);
  } catch (e) {}
}

function handleMultiplayerMessage(data) {
  switch (data.type) {
    case 'JOIN': {
      state.p2 = data.name || 'Persona 2';
      mp.peerConnected = true;
      updateMultiplayerStatusBar();
      const beacon = document.getElementById('lobby-beacon-text');
      if (beacon) beacon.innerText = '¡' + state.p2 + ' se ha conectado en vivo!';
      sound.playSuccess();
      sound.vibrate([60, 40, 60]);

      if (mp.role === 'host') {
        sendMultiplayerMessage({
          type: 'SYNC_STATE',
          p1: state.p1,
          p2: state.p2,
          currentPhase: state.currentPhase,
          currentSpinner: state.currentSpinner,
          currentAngle: state.currentAngle,
          spinsCount: state.spinsCount
        });
        setTimeout(() => {
          state.gameStarted = true;
          showScreen('screen-wheel');
          drawWheel(state.currentAngle);
          updateTurnBannerUI();
        }, 1000);
      }
      break;
    }

    case 'SYNC_STATE': {
      state.p1 = cleanName(data.p1, state.p1);
      state.p2 = cleanName(data.p2, state.p2);
      state.currentPhase = data.currentPhase || 1;
      state.currentSpinner = data.currentSpinner || 1;
      state.currentAngle = data.currentAngle || 0;
      state.spinsCount = data.spinsCount || 0;
      state.gameStarted = true;
      mp.peerConnected = true;
      updateMultiplayerStatusBar();
      sound.playSuccess();

      showScreen('screen-wheel');
      drawWheel(state.currentAngle);
      updateTurnBannerUI();
      break;
    }

    case 'SPIN': {
      sound.playTick();
      const spinnerName = data.spinner === 1 ? state.p1 : state.p2;
      const turnLabel = document.getElementById('turn-banner-label');
      if (turnLabel) turnLabel.innerText = '🎲 ' + spinnerName + ' está girando la ruleta...';

      runSynchronizedSpin(data.targetIndex, data.extraSpins, data.duration);
      break;
    }

    case 'SPIN_PHYSICS': {
      const spinnerName = data.spinner === 1 ? state.p1 : state.p2;
      const turnLabel = document.getElementById('turn-banner-label');
      if (turnLabel) turnLabel.innerText = '🎲 ' + spinnerName + ' está girando la ruleta...';
      applyRemotePhysicsEvent(data);
      break;
    }

    case 'CHALLENGE_DONE': {
      sound.playSuccess();
      sound.vibrate([100, 50, 150]);
      triggerConfetti();

      state.currentSpinner = state.currentSpinner === 1 ? 2 : 1;
      state.spinsCount++;
      state.daresCompleted++;
      updateTrackerUI();

      setTimeout(() => {
        showScreen('screen-wheel');
        drawWheel(state.currentAngle);
        updateTurnBannerUI();
      }, 1200);
      break;
    }

    case 'REACTION': {
      spawnFloatingEmoji(data.emoji);
      sound.playTick();
      break;
    }

    case 'VOTE': {
      if (data.senderRole === 'host') state.voteP1 = data.vote;
      else state.voteP2 = data.vote;
      checkBlindMatchOutcome();
      break;
    }

    case 'BLIND_MATCH_SUCCESS': {
      const waitBox = document.getElementById('blind-match-waiting');
      const succBox = document.getElementById('blind-match-success');
      if (waitBox) waitBox.style.display = 'none';
      if (succBox) succBox.style.display = 'block';
      sound.playSuccess();
      sound.vibrate([100, 50, 100, 50, 200]);
      triggerConfetti();
      break;
    }
  }
}

    /* =========================================================
       AUDIO SYNTHESIZER (Web Audio API - Zero External Files)
       ========================================================= */
    class SoundFX {
      constructor() {
        this.ctx = null;
        this.enabled = true;
      }

      init() {
        try {
          if (!this.ctx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (AudioContext) this.ctx = new AudioContext();
          }
          if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
          }
        } catch (_) {}
      }

      playTick() {
        if (!this.enabled) return;
        try {
        this.init();
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(600, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(150, this.ctx.currentTime + 0.04);
        gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.04);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.04);
        } catch (_) {}
      }

      playSuccess() {
        if (!this.enabled) return;
        try {
        this.init();
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        [523.25, 659.25, 783.99, 1046.50].forEach((freq, i) => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + i * 0.06);
          gain.gain.setValueAtTime(0.12, now + i * 0.06);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.2);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now + i * 0.06);
          osc.stop(now + i * 0.06 + 0.2);
        });
        } catch (_) {}
      }

      playBuzzer() {
        if (!this.enabled) return;
        try {
          this.init();
          if (!this.ctx) return;
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(180, now);
          osc.frequency.setValueAtTime(140, now + 0.1);
          gain.gain.setValueAtTime(0.12, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 0.3);
        } catch (_) {}
      }

      playGong() {
        if (!this.enabled) return;
        try {
        this.init();
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        [220, 277.18, 329.63].forEach(freq => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);
          gain.gain.setValueAtTime(0.2, now);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 1.8);
        });
        } catch (_) {}
      }

      vibrate(ms) {
        if (navigator.vibrate) {
          try { navigator.vibrate(ms); } catch (e) {}
        }
      }
    }

    const sound = new SoundFX();

    /* =========================================================
       ENCODED CONTENT PAYLOAD (Privacy Obfuscation Layer)
       ========================================================= */
    const _DECODED_DB = {"DEFAULT_QUESTIONS": {"1": ["¿Cuál es la señal más clara de que una cita va increíblemente bien?", "¿Qué costumbre tuya en casa espantaría a una visita formal o a una pareja en la primera semana?", "¿Cuál ha sido tu compra más inútil, impulsiva y ridícula a las 2 de la mañana por internet?", "¿Qué red flag perdonarías casi sin dudar solo si la persona es absurdamente atractiva?", "¿Qué es lo más vergonzoso que te ha pasado en un bar o restaurante frente a todo el mundo?", "Si tus amigos escribieran una reseña de ti en Google, ¿qué dirían?", "¿Cuál es tu gusto culposo de música o series que jamás admites frente a desconocidos?", "¿Qué comida deliciosa jamás comerías en una primera cita por miedo a un desastre?", "¿Cuál es el plan más espontáneo que has dicho que sí sin pensarlo?", "¿Cuál fue el primer detalle exacto que miraste en mí cuando nos encontramos hoy?", "¿Te fijas primero en los labios, la mirada o la vibra general al conocer a alguien?", "Si tuvieras que describirme con tres adjetivos coquetos ahora mismo, ¿cuáles serían?", "¿Qué tipo de perfume o aroma en una persona te hace girar la cabeza de inmediato en la calle?", "¿Prefieres que en una primera cita la otra persona sea tímida o que vaya directo al grano?", "¿Qué gesto o movimiento sutil de alguien te parece irresistible sin que se dé cuenta?", "¿Qué tan fácil es hacerte sonrojar o tienes cara de póker profesional?", "¿Qué prenda o detalle de lo que llevas puesto hoy te hace sentir más atractiva/o o segura/o?"], "2": ["¿Qué es lo primero y más raro que sueles stalkear en redes antes de salir con alguien nuevo?", "¿Cuál ha sido el mensaje o audio más comprometedor que enviaste por error al chat equivocado?", "¿Qué es lo más cringe o ridículo que alguien ha intentado hacer para impresionarte en una cita?", "¿Qué manía o TOC tienes que te hace parecer un poquito desquiciada/o si alguien vive contigo?", "¿Alguna vez te has quedado dormida/o en una cita o en el cine con alguien? Cuenta la verdad.", "¿Cuál ha sido el apodo más cursi o ridículo que has usado o te han puesto en una relación?", "¿Qué mentira piadosa dijiste en tu perfil de citas o en redes que no es 100% real?", "¿Has tenido alguna cita tan desastrosa que ahora te parece una anécdota de comedia stand-up?", "¿Qué gesto o mirada de alguien te acelera el pulso en menos de 3 segundos?", "¿Te consideras una persona fácil de tentar o tu fuerza de voluntad es indestructible?", "¿Cuál ha sido el lugar más inesperado o arriesgado donde te han dado un beso inolvidable?", "¿Eres de las personas que espera a que den el primer paso o prefieres tomar el control?", "¿Qué te parece más seductor: que te hablen bajito al oído o que te sostengan la mirada sin hablar?", "¿Qué parte de tu personalidad sueles ocultar al principio porque es demasiado intensa?", "¿Qué prenda o accesorio consideras tu arma secreta para una noche especial?", "¿Qué estás pensando de mí en este instante pero todavía te da un poquito de pena decir?"], "3": ["¿Cuál ha sido tu momento más incómodo o gracioso en la intimidad del que hoy no paras de reírte?", "¿Qué es lo más espontáneo que has hecho por alguien que te gustaba?", "¿Alguna vez te han pillado en una situación muy comprometedora? ¿Quién fue y qué cara puso?", "¿Qué canción o sonido arruinaría por completo un momento romántico o apasionado para ti?", "¿Qué es lo más descarado que has hecho en público creyendo que nadie te estaba viendo?", "¿Cuál ha sido la propuesta más rara o inesperada que te han hecho por mensaje directo?", "¿Alguna vez has tenido una fantasía con alguien que sabes que está totalmente prohibido?", "¿Qué te despierta más ganas: la forma en que te tocan las manos o cómo te respiran cerca del cuello?", "¿Cuál es tu zona más sensible o punto débil que si te tocan pierdes la concentración?", "¿Qué pensamiento pícaro o atrevido te pasó por la mente mirándome hace un rato?", "¿Qué te parece más provocador: lo que se insinúa por debajo de la ropa o lo que se dice con palabras?", "¿Qué tipo de besos son tus favoritos: lentos y suaves o intensos y con mordida?", "¿Qué detalle de mi cuerpo o de mi forma de hablar te ha llamado más la atención hoy?", "¿Si tuviéramos 10 minutos a solas en este bar sin testigos, qué haríamos?"], "4": ["¿Qué es lo primero que haces a la mañana siguiente cuando una noche sale increíblemente bien?", "¿Cuál ha sido la mentira más descarada que has inventado para escaparte a ver a alguien?", "¿Qué es lo que más te desconcentra o te da risa en medio de un momento súper íntimo?", "¿Qué secreto picante tuyo sorprendería a cualquiera que te conozca en tu faceta seria?", "¿Cuál es tu límite absoluto en una cita que jamás cruzarías en la primera noche?", "¿Qué te hace perder el control absoluto cuando estás a solas con alguien que te atrae?", "¿Qué ropa interior llevas puesta en este momento y por qué la elegiste para hoy?", "¿Prefieres que esta noche termine en un beso de despedida o en un lugar mucho más privado?", "¿Qué es lo más atrevido que te gustaría que intentáramos una vez salgamos de este lugar?", "¿Qué te gustaría que te susurrara al oído si estuviéramos completamente solos en este instante?"]}, "EVERGREEN_QUESTIONS": {"1": ["⭐️ ¿Qué tan acertada fue la primera impresión que tuviste de mí frente a cómo soy ahora?", "⭐️ ¿Qué detalle nuevo o expresión mía acabas de notar en estos últimos minutos de charla?", "⭐️ Si tuvieras que calificar la vibra y el ambiente de esta mesa en este instante, ¿qué nota le pones?", "⭐️ Si tuvieras que mandarle un sticker de WhatsApp a tu mejor amigo/a sobre cómo va esta cita, ¿cuál enviarías?"], "2": ["⭐️ Si tuvieras que enviarle un audio de 5 segundos a tu confidente sobre esta cita ahora mismo, ¿qué le dirías?", "⭐️ ¿Qué momento de esta noche ha sido tu favorito hasta ahora?", "⭐️ ¿Qué pensamiento curioso se te cruzó por la cabeza hace un instante mientras me escuchabas hablar?", "⭐️ Mirándome a los ojos: ¿qué crees que se me pasa por la mente cuando te quedas callada/o mirándome?"], "3": ["⭐️ Mírame a los ojos durante 5 segundos: ¿qué crees que se me está antojando hacer contigo ahora mismo?", "⭐️ En este preciso momento con las bebidas encima, ¿qué tan tentador te parece seguir la noche?", "⭐️ Dime la verdad: ¿sientes que la tensión en esta mesa ha subido o bajado desde que empezamos a jugar?", "⭐️ Si fueras a pedirme un favor atrevido antes de pedir la cuenta, ¿cuál sería?"], "4": ["⭐️ Si nos paramos de esta mesa en 2 minutos, ¿cuál es el primer plan que se te viene a la mente?", "⭐️ Di la verdad absoluta mirándome fijamente: ¿te estás aguantando las ganas de darme un beso en este instante?", "⭐️ Si fueras tú quien toma la decisión final ahora mismo, ¿pedimos otro trago o nos vamos a un sitio privado?"]}, "DEFAULT_DARES": {"1": ["Comparar manos: Toma la mano de tu acompañante, apóyala sobre la tuya y dile si la sientes más suave o más cálida.", "Mirada fija: Sostén la mirada a los ojos de tu acompañante durante 15 segundos intentando no reírte.", "Selfie divertida: Tómense o tómate una foto haciendo el gesto gracioso que tu acompañante elija.", "Lectura de mano: Toma la mano de tu acompañante con ambas manos por 20 segundos y adivínale un futuro divertido.", "Pose de portada: Tómense una selfie como si fueran la portada de una revista.", "Lectura en frío: Mira a los ojos a tu acompañante y lanza 2 teorías curiosas sobre su personalidad.", "Filtro cero: Di qué fue lo primero que te llamó la atención de tu acompañante hoy."], "2": ["Mano entrelazada: Toma la mano de tu acompañante con los dedos entrelazados sobre la mesa durante 1 minuto mientras siguen charlando.", "Modo pareja: Tómate de la mano o del brazo de tu acompañante como si fueran novios de toda la vida durante 1 minuto.", "El test del perfume: Acércate un momento a su cuello, siente su aroma por 5 segundos y califícalo de 1 a 10.", "Secreto al oído: Acércate a su oído y cuéntale en voz baja qué fue lo primero que pensaste al verlo/a llegar hoy.", "Beso en la mejilla: Dale un beso suave y lento en la mejilla, quedándote cerquita durante 3 segundos.", "Catador de suavidad: Toca con dos dedos su mejilla o antebrazo y da una reseña exagerada calificando su piel.", "El apodo secreto: Susúrrale al oído el apodo más tierno o gracioso que le pondrías si fueran pareja.", "Choque de manos lento: Junten las palmas sobre la mesa y midan quién tiene los dedos más largos."], "3": ["📸 Foto-multa de novios: Tómense ahora mismo una selfie juntos como si fueran novios y pónganla (o ponla tú) de foto de perfil en WhatsApp hasta que pasen al Nivel 4.", "Foto favorita: Abre tu galería y muéstrale durante 5 segundos una foto tuya donde sientas que te ves muy bien o atractiva/o.", "Pregunta sin filtro: Responde con total sinceridad a una pregunta curiosa o íntima que tu acompañante quiera hacerte.", "Detalle oculto: Cuenta en voz baja al oído de qué color o estilo es la prenda interior que elegiste hoy.", "Cercanía al oído: Acércate muy cerca de su oreja o cuello durante 10 segundos en silencio sin reírte.", "Masaje relajante: Dale un masaje suave en los hombros y la nuca a tu acompañante durante 30 segundos.", "Brindis de mirada: Toma un buen sorbo de tu bebida sosteniendo la mirada fija en los ojos de tu acompañante.", "Nota secreta: Escríbele por WhatsApp o en una servilleta algo que te dé curiosidad o ganas de intentar con él/ella hoy.", "Nota prohibida: Escríbele en una servilleta lo más atrevido que quieres hacer después.", "Agarre de cintura: Con su permiso, tómale la cintura, acércale y sostén la mirada 5 segundos."], "4": ["Deseo en las palmas (los dos): Tómense de las manos en silencio mirándose a los ojos; durante 30 segundos ambos acarician las palmas y dedos del otro expresando con sensualidad, roces y presión todas las ganas y lo que quieren hacer juntos al salir del bar.", "Secreto en el espejo: Ve un momento al baño, tómate una foto coqueta en el espejo mostrando un detalle discreto de tu prenda interior y muéstrasela 5 segundos solo desde tu propio celular (sin enviarla).", "Beso en el cuello: Acércate con disimulo y dale un beso suave y lento en el cuello sin que las demás mesas lo noten.", "Toque travieso: Con disimulo, dale un apretón juguetón en la cintura por 5 segundos.", "Mano cómplice: Bajo la mesa, entrelaza tu mano con la suya y no la sueltes por 1 minuto.", "Beso cómplice (20 segundos): Toma suavemente su rostro con tus manos y dense un beso lento y sin prisa.", "Mordisco suave: Acércate a su cuello o lóbulo de la oreja y dale un mordisquito suave con total sutileza."]}, "AI_EXTRA_DARES": {"1": ["Brindis de miradas: Choquen sus vasos y beban un sorbo sosteniendo la mirada fijamente sin decir una palabra.", "Cumplido de cerca: Mira un rasgo específico del rostro de tu acompañante y dile en voz baja por qué te llama la atención.", "Contacto sutil: Apoya tu mano sobre el antebrazo de tu acompañante durante 20 segundos mientras siguen charlando.", "Duelo de sonrisas: Mírense de cerca durante 15 segundos; el primero en sonreír o bajar la mirada toma un sorbo.", "El pulso: Toca suavemente su muñeca por 15 segundos y adivina si está relajado/a o nervioso/a."], "2": ["Acomodar detalle: Acomódale con delicadeza un mechón de cabello o el cuello de su camisa tomándote tu tiempo.", "Caricia de palma: Toma su mano y desliza lentamente la yema de tu dedo por el centro de su palma por 20 segundos.", "Roce de rodillas: Mantengan las rodillas en contacto por debajo de la mesa durante la siguiente ronda.", "Susurro cómplice: Acércate a su oído y dile en voz baja qué rasgo suyo te dio más curiosidad hoy.", "Saludo de caballero/dama: Toma su mano con suavidad y dale un beso corto en el dorso sosteniendo la mirada."], "3": ["Contacto cómplice: Apoya tu mano suavemente sobre la rodilla o pierna de tu acompañante debajo de la mesa durante el siguiente turno.", "Susurro provocador: Acércate a su oreja y susúrrale qué harías con él/ella si las luces del bar se apagaran 30 segundos.", "Juego de labios: Mírale fijamente los labios a tu acompañante durante 10 segundos y luego muérdete el labio suavemente.", "Caricia en la nuca: Pasa tus dedos suavemente por su nuca durante 15 segundos mientras siguen conversando.", "Confesión al oído: Acércate y dile en voz muy baja qué es lo que más te gusta de cómo va la cita hasta ahora."], "4": ["Caricia bajo la chaqueta: Desliza tu mano por la parte baja de su espalda bajo la chaqueta o camisa durante 15 segundos.", "Beso cerca de los labios: Dale un beso suave y lento en la mejilla, justo al borde de la comisura de sus labios.", "Mano en la pierna: Mantén tu mano apoyada sobre su muslo por debajo de la mesa durante los próximos 20 segundos.", "Susurro de salida: Dile muy cerca al oído cuál es el primer lugar donde te gustaría darle un beso cuando salgan de aquí.", "Beso sin prisa: Acércate despacio y dale un beso suave que dure al menos 15 segundos."]}, "PHOTO_CHALLENGES": {"1": ["📸 La foto más chistosa: Busca en tu galería la foto más graciosa o absurda que tengas y muéstrala desde tu celular.", "📸 Foto de infancia: Muestra desde tu celular una foto tuya de cuando eras niño/a o de tu época más joven.", "📸 Última captura: Muestra desde tu pantalla el último meme o captura de pantalla que guardaste en tu galería.", "📸 Recuerdo feliz: Muestra una foto de un viaje o día increíble que tengas en el celular y cuenta la historia en 30 segundos."], "2": ["📸 La foto más vergonzosa: Muestra desde tu celular esa foto de fiesta, resaca o momento cómico que jamás subirías a redes.", "📸 Selfie descartada: Muestra la última selfie que te tomaste y que al final decidiste no publicar en ningún lado.", "📸 Ruleta de galería: Abre tu galería, desliza rápido con los ojos cerrados y muestra la foto donde caiga tu dedo (o cuenta su historia).", "📸 Foto prohibida de amigos: Muestra una foto graciosa donde salgas con amigos o en una situación muy espontánea."], "3": ["📸 Foto-multa de novios: Tómense ahora mismo una selfie juntos como si fueran novios y pónganla (o ponla tú) de foto de perfil en WhatsApp hasta que pasen al Nivel 4.", "📸 La foto más sexy (Plano intermedio): Muestra desde tu celular una foto tuya de plano medio o cuerpo entero donde sientas que te ves muy bien.", "📸 Foto de playa o entreno: Muestra desde tu pantalla una foto tuya en vestido de baño, ropa deportiva o recién arreglado/a para salir.", "📸 Foto para tentar: Muestra desde tu celular cuál sería la foto tuya que usarías para llamarle la atención a alguien que te encanta.", "📸 Favorita oculta: Muestra durante 5 segundos desde tu celular una foto coqueta que te hayas tomado frente al espejo y nunca hayas subido."], "4": ["📸 Nude en mano (5 segundos): Sin enviarla ni soltar tu celular, abre tu galería o carpeta oculta y muéstrale durante 5 segundos una foto tuya sin ropa.", "📸 Ropa interior (Solo desde tu mano): Sin enviarla, muéstrale desde tu propio celular por 5 segundos una foto tuya en ropa interior o lencería.", "📸 Carpeta prohibida (5 segundos): Sin compartirla, deja que vea desde tu mano por 5 segundos la foto o video más íntimo y sexual que tengas guardado.", "📸 Nude o prenda interior del momento: Si no tienes ninguna guardada, ve un minuto al baño, tómate una mostrando ropa interior o piel y enséñasela 5 segundos desde tu mano (luego puedes borrarla)."]}, "funnyDilemmas": ["Confesión espontánea: Si tuvieras que contar la anécdota más vergonzosa de tu vida amorosa en 30 segundos, ¿cuál sería?", "Dilema absurdo: ¿Preferirías que tu pareja revise todo tu historial de búsqueda de Google o que revise tu galería de fotos?", "Sinceridad pura: ¿Qué manía tienes al salir que la gente que apenas te conoce consideraría un poco rara?", "Test de red flags: Si tuvieras que admitir una red flag tuya con una sonrisa, ¿cuál dirías que es?", "Pregunta incómoda: ¿Alguna vez has dicho 'me encantas' o 'te quiero' solo por compromiso o presión del momento?", "Situación de bar: Si en este instante se derramara la cerveza en la mesa, ¿quién de los dos crees que reaccionaría peor?"], "spicyDilemmas": ["Curiosidad atrevida: Mirándome fijamente ahora mismo, ¿qué es lo primero que se te pasa por la cabeza?", "Tensión en la mesa: En una escala del 1 al 10, ¿qué tan magnética sientes la conexión entre los dos hoy?", "Pregunta sin filtros: ¿Qué gesto o caricia consideras que es tu debilidad absoluta cuando alguien te atrae?", "Secreto de la noche: Si tuvieras que pedirme un deseo o reto en secreto ahora mismo, ¿qué me pedirías?", "Química pura: ¿Sientes que la química entre nosotros es más mental o más física en este punto de la cita?", "Complicidad: Si nos fuéramos de este lugar en los próximos 10 minutos, ¿a qué plan o lugar te gustaría ir?"], "BED_CATEGORIES": [{"id": "cat_phase1_start", "phaseNum": 1, "tag": "Fase 1 · Previa", "title": "¿Qué te provoca en la previa?", "subtitle": "Elige sin miedo; solo salen tus coincidencias.", "isLimit": false, "items": [{"id": "p1_slow_strip", "emoji": "👗", "shortLabel": "Desvestir lento a besos", "p1Ask": "¿Te gustaría desvestir lento a {p2} a punta de besos?", "p2Ask": "¿Te gustaría que {p1} te desvista lento besando cada zona?", "text": "Quitar cada prenda despacio recorriendo la piel con besos.", "craze": 1}, {"id": "p1_massage", "emoji": "💆", "shortLabel": "Masajes sensuales mutuos", "p1Ask": "¿Te gustaría hacerle un masaje sensual a {p2} y recibir uno igual?", "p2Ask": "¿Te gustaría que {p1} te haga un masaje sensual y devolverle uno igual?", "text": "Espalda, cuello y piel sin apuro antes de subir la temperatura.", "craze": 1}, {"id": "p1_oral_her", "emoji": "👅", "shortLabel": "Oral largo para ella", "p1Ask": "¿Te gustaría bajar a consentir a {p2} sin afán?", "p2Ask": "¿Te gustaría que {p1} baje a consentirte largo y despacio?", "text": "Dedicarse con calma a su placer oral antes de ir directo.", "craze": 2}, {"id": "p1_oral_him", "emoji": "🔥", "shortLabel": "Oral largo para él", "p1Ask": "¿Te gustaría que {p2} baje por ti sin mirar el reloj?", "p2Ask": "¿Te gustaría consentir abajo a {p1} con calma y juego?", "text": "Previa enfocada en provocarlo despacio antes del plato fuerte.", "craze": 2}, {"id": "p1_teeth_undies", "emoji": "🫦", "shortLabel": "Quitar lencería con los dientes", "p1Ask": "¿Te gustaría bajarle la prenda íntima a {p2} con los dientes?", "p2Ask": "¿Te gustaría que {p1} te quite la prenda con los dientes?", "text": "Sin usar las manos: solo labios y dientes para empezar.", "craze": 2}, {"id": "p1_teeth_boxers", "emoji": "🦷", "shortLabel": "Bajar bóxer con los dientes", "p1Ask": "¿Te gustaría que {p2} te baje el bóxer con los dientes?", "p2Ask": "¿Te gustaría bajarle el bóxer a {p1} con los dientes?", "text": "Ella toma la iniciativa quitando el bóxer sin manos.", "craze": 3}, {"id": "p1_keep_lingerie", "emoji": "🩲", "shortLabel": "Hacerlo con lencería puesta", "p1Ask": "¿Te gustaría hacerlo viendo a {p2} en lencería puesta?", "p2Ask": "¿Te gustaría dejar la lencería puesta y solo apartarla?", "text": "Mantener el morbo de la prenda puesta durante la acción.", "craze": 2}, {"id": "p1_facesitting", "emoji": "👑", "shortLabel": "Sentarse arriba (Facesitting)", "p1Ask": "¿Te gustaría que {p2} se siente arriba mandando en tu cara?", "p2Ask": "¿Te gustaría sentarte encima de {p1} y llevar tú el ritmo?", "text": "Ella marca la presión, la cercanía y el tiempo.", "craze": 3}, {"id": "p1_ice_heat", "emoji": "🧊", "shortLabel": "Juego con hielo y calor", "p1Ask": "¿Te gustaría pasar hielo y aliento tibio por la piel de {p2}?", "p2Ask": "¿Te gustaría jugar con hielo y besos calientes junto a {p1}?", "text": "Contraste frío y caliente por cuello, pecho y abdomen.", "craze": 2}]}, {"id": "cat_phase2_action", "phaseNum": 2, "tag": "Fase 2 · Acción", "title": "¿Qué intensidad quieren en plena acción?", "subtitle": "Equilibrado entre lo que ambos disfrutan.", "isLimit": false, "items": [{"id": "p2_ride_control", "emoji": "🏇", "shortLabel": "Ella arriba mandando el ritmo", "p1Ask": "¿Te gustaría que {p2} se suba encima y mande en el ritmo?", "p2Ask": "¿Te gustaría cabalgar arriba de {p1} marcando tú la velocidad?", "text": "Control total arriba, contacto visual y ritmo propio.", "craze": 3}, {"id": "p2_forbidden_curiosity", "emoji": "😈", "shortLabel": "Curiosidad prohibida", "p1Ask": "¿Te gustaría probar con {p2} algo que nunca has intentado?", "p2Ask": "¿Te gustaría probar con {p1} algo que nunca has intentado?", "text": "Ir con calma y confianza solo si ambos dicen sí.", "craze": 4}, {"id": "p2_hair_pull", "emoji": "✊", "shortLabel": "Sujetar del cabello desde la nuca", "p1Ask": "¿Te gustaría jalar suave del cabello de {p2} desde la nuca?", "p2Ask": "¿Te gustaría que {p1} te sujete el cabello en pleno ritmo?", "text": "Agarre firme desde la nuca para marcar el compás.", "craze": 3}, {"id": "p2_spankings", "emoji": "🍑", "shortLabel": "Nalgadas firmes", "p1Ask": "¿Te gustaría darle nalgadas firmes a {p2}?", "p2Ask": "¿Te gustaría recibir nalgadas firmes de {p1}?", "text": "Al ritmo del movimiento dejando calor en la piel.", "craze": 3}, {"id": "p2_scratch_back", "emoji": "💅", "shortLabel": "Uñas en la espalda", "p1Ask": "¿Te gustaría que {p2} te clave las uñas en la espalda?", "p2Ask": "¿Te gustaría clavarle las uñas en la espalda a {p1}?", "text": "Dejar marca suave en hombros y espalda cuando suba la intensidad.", "craze": 2}, {"id": "p2_dirty_talk", "emoji": "🤫", "shortLabel": "Hablar sin filtro al oído", "p1Ask": "¿Te gustaría decirle cosas morbosas al oído a {p2}?", "p2Ask": "¿Te gustaría que {p1} te hable sin filtro al oído?", "text": "Susurros, órdenes y ganas dichas en voz baja sin pena.", "craze": 3}, {"id": "p2_pillow_deep", "emoji": "🛋️", "shortLabel": "Almohada bajo cadera", "p1Ask": "¿Te gustaría poner almohada bajo {p2} para llegar más profundo?", "p2Ask": "¿Te gustaría almohada bajo la cadera para sentir más a {p1}?", "text": "Ángulo perfecto para máxima profundidad y roce.", "craze": 2}, {"id": "p2_double_touch", "emoji": "✨", "shortLabel": "Doble estímulo para ella", "p1Ask": "¿Te gustaría sumar manos o juguete para hacer volar a {p2}?", "p2Ask": "¿Te gustaría doble estímulo con {p1} al mismo tiempo?", "text": "Combinar estimulación externa e interna en plena acción.", "craze": 3}, {"id": "p2_mirror_view", "emoji": "🪞", "shortLabel": "Frente al espejo", "p1Ask": "¿Te gustaría hacerlo con {p2} viéndose frente al espejo?", "p2Ask": "¿Te gustaría hacerlo frente al espejo junto a {p1}?", "text": "Luz tenue y vista completa de cada movimiento.", "craze": 2}]}, {"id": "cat_phase2_kamasutra", "phaseNum": 2, "tag": "📿 Kamasutra · 10 Poses", "title": "¿Qué poses nuevas quieren probar?", "subtitle": "5 de conexión cercana y 5 más dinámicas. Solo salen sus Matches.", "isLimit": false, "items": [{"id": "km_alineacion", "emoji": "✨", "poseSvgId": "alineacion", "shortLabel": "Pose: La Alineación (CAT)", "p1Ask": "¿Te gustaría probar con {p2} La Alineación piel con piel a ritmo lento?", "p2Ask": "¿Te gustaría probar con {p1} La Alineación piel con piel con contacto cercano?", "text": "Clásica de conexión cercana arriba, ritmo pausado y contacto continuo.", "craze": 2}, {"id": "km_abrazocruzado", "emoji": "💞", "poseSvgId": "abrazocruzado", "shortLabel": "Pose: El Abrazo Cruzado", "p1Ask": "¿Te gustaría probar El Abrazo Cruzado frente a frente con {p2}?", "p2Ask": "¿Te gustaría probar El Abrazo Cruzado frente a frente con {p1}?", "text": "Sentados frente a frente con piernas cruzadas en la cintura y brazos al cuello.", "craze": 2}, {"id": "km_mariposa", "emoji": "🦋", "poseSvgId": "mariposa", "shortLabel": "Pose: La Mariposa", "p1Ask": "¿Te gustaría llevar a {p2} al borde en la pose de La Mariposa?", "p2Ask": "¿Te gustaría probar La Mariposa al borde de la cama con {p1}?", "text": "Recostada al borde con piernas elevadas hacia los hombros mientras la sostienen de pie.", "craze": 3}, {"id": "km_tijera", "emoji": "✂️", "poseSvgId": "tijera", "shortLabel": "Pose: La Tijera", "p1Ask": "¿Te gustaría entrelazarte de lado con {p2} en La Tijera?", "p2Ask": "¿Te gustaría entrelazarte de lado con {p1} en La Tijera?", "text": "Recostados de lado en ángulos cruzados, mirada directa y manos libres.", "craze": 2}, {"id": "km_esfinge", "emoji": "🦁", "poseSvgId": "esfinge", "shortLabel": "Pose: La Esfinge", "p1Ask": "¿Te gustaría guiar a {p2} desde atrás en La Esfinge?", "p2Ask": "¿Te gustaría hacer La Esfinge apoyada en antebrazos con {p1}?", "text": "Boca abajo con pecho levemente arqueado sobre antebrazos y ritmo guiado detrás.", "craze": 3}, {"id": "km_puente", "emoji": "🌉", "poseSvgId": "puente", "shortLabel": "Pose: El Puente (Arco)", "p1Ask": "¿Te gustaría probar El Puente en arco junto a {p2}?", "p2Ask": "¿Te gustaría hacer El Puente elevando caderas en arco con {p1}?", "text": "Caderas elevadas en arco sostenidas mientras acompañan de frente.", "craze": 4}, {"id": "km_trono", "emoji": "👑", "poseSvgId": "trono", "shortLabel": "Pose: El Trono (En Silla)", "p1Ask": "¿Te gustaría sentar a {p2} encima tuyo en silla (El Trono)?", "p2Ask": "¿Te gustaría subirte encima de {p1} en silla (El Trono)?", "text": "Sentados en silla o sillón marcando el ritmo frente a frente.", "craze": 3}, {"id": "km_cascada", "emoji": "🌊", "poseSvgId": "cascada", "shortLabel": "Pose: La Cascada", "p1Ask": "¿Te gustaría probar el ángulo inclinado de La Cascada con {p2}?", "p2Ask": "¿Te gustaría inclinarte hacia atrás apoyada en brazos en La Cascada con {p1}?", "text": "Torso inclinado hacia atrás apoyado en brazos con ángulo abierto.", "craze": 4}, {"id": "km_balanza", "emoji": "⚖️", "poseSvgId": "balanza", "shortLabel": "Pose: La Balanza (De Pie)", "p1Ask": "¿Te gustaría sostener la pierna de {p2} de pie en La Balanza?", "p2Ask": "¿Te gustaría apoyar tu pierna en la cadera de {p1} en La Balanza?", "text": "De pie cara a cara con una pierna elevada rodeando la cintura.", "craze": 4}, {"id": "km_carretilla", "emoji": "🔥", "poseSvgId": "carretilla", "shortLabel": "Pose: La Carretilla", "p1Ask": "¿Te gustaría sostener las piernas de {p2} de pie en La Carretilla?", "p2Ask": "¿Te gustaría probar La Carretilla sostenida de pie por {p1}?", "text": "Brazos firmes adelante y piernas sostenidas arriba a la altura de la cintura.", "craze": 4}]}, {"id": "cat_phase3_climax", "phaseNum": 3, "tag": "Fase 3 · Clímax", "title": "¿Cómo te gustaría cerrar la noche?", "subtitle": "Cierre perfecto entre los dos.", "isLimit": false, "items": [{"id": "p3_her_first", "emoji": "🌟", "shortLabel": "Que ella termine primero", "p1Ask": "¿Te gustaría asegurarte de que {p2} termine primero sí o sí?", "p2Ask": "¿Te gustaría que {p1} se enfoque primero en hacerte terminar?", "text": "Prioridad total en su clímax antes de cerrar.", "craze": 2}, {"id": "p3_intense_finish", "emoji": "🔥", "shortLabel": "Final intenso", "p1Ask": "¿Te gustaría un final intenso con {p2}?", "p2Ask": "¿Te gustaría un final intenso con {p1}?", "text": "Final directo y cómplice solo si ambos lo eligen.", "craze": 4}, {"id": "p3_same_time", "emoji": "💥", "shortLabel": "Terminar al mismo tiempo", "p1Ask": "¿Te gustaría buscar terminar exactamente al tiempo con {p2}?", "p2Ask": "¿Te gustaría llegar al clímax al mismo tiempo que {p1}?", "text": "Coordinar el último tramo para explotar juntos.", "craze": 1}, {"id": "p3_eye_contact", "emoji": "👁️", "shortLabel": "Mirarse fijo al terminar", "p1Ask": "¿Te gustaría mirar fijo a los ojos a {p2} justo al terminar?", "p2Ask": "¿Te gustaría sostener la mirada con {p1} justo al llegar?", "text": "Cero desviar la mirada en el segundo exacto.", "craze": 2}, {"id": "p3_on_body", "emoji": "💦", "shortLabel": "Terminar sobre la piel", "p1Ask": "¿Te gustaría terminar sobre la piel caliente de {p2}?", "p2Ask": "¿Te gustaría sentir el final de {p1} sobre tu piel?", "text": "Abdomen, pecho o espalda como cierre visual.", "craze": 3}, {"id": "p3_hold_after", "emoji": "🫂", "shortLabel": "Abrazo piel con piel después", "p1Ask": "¿Te gustaría quedarte abrazado piel con piel con {p2} después?", "p2Ask": "¿Te gustaría un abrazo largo piel con piel con {p1} después?", "text": "Bajar pulsaciones abrazados sin salir de la cama.", "craze": 1}, {"id": "p3_morning_sex", "emoji": "☀️", "shortLabel": "Mañanero obligatorio", "p1Ask": "¿Te gustaría repetir mañanero apenas despiertes con {p2}?", "p2Ask": "¿Te gustaría un mañanero con {p1} apenas abran los ojos?", "text": "Segunda ronda obligatoria al amanecer.", "craze": 2}]}, {"id": "cat_phase4_limits", "phaseNum": 4, "tag": "Fase 4 · Límites", "title": "🚫 ¿Qué prefieres evitar hoy?", "subtitle": "Cuidado mutuo para relajarse al 100%.", "isLimit": true, "items": [{"id": "c96", "emoji": "🚫", "shortLabel": "Nada de presión al cuello", "text": "No apretar el cuello"}, {"id": "c97", "emoji": "🚫", "shortLabel": "Sin dolor ni nalgadas fuertes", "text": "Sin nalgadas fuertes ni dolor"}, {"id": "c98", "emoji": "🚫", "shortLabel": "Cero fotos ni grabaciones", "text": "Cero fotos ni grabaciones"}, {"id": "c99", "emoji": "🚫", "shortLabel": "No ir directo sin previa", "text": "No ir directo sin calentamiento previo"}, {"id": "c100", "emoji": "🚫", "shortLabel": "Sin palabras agresivas", "text": "Sin palabras agresivas ni despectivas"}, {"id": "c_nolimit", "emoji": "🔥", "shortLabel": "¡Cero límites hoy! (Abierto/a)", "text": "¡Cero límites hoy! Estoy abierto/a a probar"}]}], "AWKWARD_QUESTIONS": {"1": ["¿Cuál ha sido la trampa o jugada más torcida que has hecho en tu vida y de la que saliste totalmente impune?", "¿Qué costumbre rara o absurda tenías de pequeño/a que hoy jamás admitirías en público?", "Cero falsa modestia: ¿cuál sabes perfectamente que es tu mayor arma física de seducción y la usas a tu favor?", "Sin quedar bien: ¿qué te baja el interés más rápido en una primera cita, notar tacañería o notar cero chispa al hablar?", "Sé sincero/a: ¿te ves casado/a algún día o eres de los que huye apenas escucha la palabra compromiso?"], "2": ["Prohibido salir con 'yo nunca': ¿qué es lo más cerca que has estado de ser infiel o lo más cuestionable que hiciste teniendo pareja?", "Si despertaras mañana en el cuerpo del sexo opuesto por 24 horas, ¿qué sería lo primero (pícaro o prohibido) que probarías?", "Confiesa a qué edad fue tu primera vez y qué detalle ridículo o torpe pasó ese día que nunca se te olvidó.", "Hora de confesarse: ¿cuál ha sido tu escena de celos, stalkeo o jugada más tóxica con una pareja?", "Sin rodeos: ¿quieres tener hijos algún día o cero? Y si sí, confiesa el nombre exacto que les pondrías para que yo lo juzgue sin piedad."], "3": ["Sin decir 'ninguno': ¿qué fetiche, gusto secreto o morbo en la cama te prende muchísimo pero te da pena pedir al principio?", "Del 1 al 10, ¿qué tan alto es tu apetito sexual y cuántas veces por semana es tu número ideal cuando alguien te encanta de verdad?", "Prohibido decir 'depende': ¿eres team beso en la primera cita sí o no, y cómo va pintando el veredicto de esta noche?", "Si hoy hablaran conmigo tus dos últimas exparejas, ¿en qué defecto real tuyo coincidirían las dos sin dudar?", "Sin adornarlo: ¿qué es lo más falso o hipócrita que haces en tu vida social o en redes para aparentar que todo está perfecto?"], "4": ["Cero hipocresía: ¿cuál es tu condición real para estar con alguien sin preservativo, y alguna vez te saltaste tu propia regla por calentura del momento?", "Confesión de vestidor: ¿cuál es tu prenda interior 'de ataque' favorita para seducir, y qué estilo o color te vuelve loco/a verle puesto a tu pareja?", "Sin quedar bien: ¿alguna vez estuviste o te acostaste con alguien solo por despecho, aburrimiento o no estar solo/a?", "¿Cuál ha sido el lugar más arriesgado o prohibido donde estuviste a punto de que te pillaran con alguien?", "Prohibido responder solo sí o no: ¿te has grabado o te grabarías teniendo sexo alguna vez, y cuál sería tu única regla para hacerlo?"]}};
    const DEFAULT_QUESTIONS = _DECODED_DB.DEFAULT_QUESTIONS;
    const AWKWARD_QUESTIONS = _DECODED_DB.AWKWARD_QUESTIONS;
    const EVERGREEN_QUESTIONS = _DECODED_DB.EVERGREEN_QUESTIONS;
    const DEFAULT_DARES = _DECODED_DB.DEFAULT_DARES;
    const AI_EXTRA_DARES = _DECODED_DB.AI_EXTRA_DARES;
    const PHOTO_CHALLENGES = _DECODED_DB.PHOTO_CHALLENGES;
    const BED_CATEGORIES = _DECODED_DB.BED_CATEGORIES;

    /* =========================================================
       GAME STATE MANAGEMENT
       ========================================================= */
    const state = window.state = {
      gameStarted: false,
      currentScreen: 'screen-setup',
      p1: 'Persona 1',
      p2: 'Persona 2',
      hours: 2,
      noAlcohol: false,
      demoMode: false,
      demoSpinsLeft: 0,
      wspHotCount: 0,
      spinsCount: 0,
      n4SpinsCount: 0,
      flagHitsCount: 0,
      roomUnlocked: false,
      daresCompleted: 0,
      phaseDaresCount: { 1: 0, 2: 0, 3: 0, 4: 0 },
      daresPerPhase: { 1: 10, 2: 10, 3: 8, 4: 8 },
      totalDaresToExit: 36,
      currentPhase: 1,
      currentSpinner: 1, // 1 = Jugador 1, 2 = Jugador 2
      isSpinning: false,
      currentAngle: Math.PI / 2 - Math.PI / 12,
      activeTimer: null,
      isLevelLocked: false,
      customDares: loadCustomDaresSafe(DEFAULT_DARES),
      usedQuestions: new Set(),
      usedAwkward: new Set(),
      usedDares: new Set(),
      usedAiDares: new Set(),
      usedPhotos: new Set(),
      lastDareWasAI: false,
      voteP1: null,
      voteP2: null,
      bedVoter: 2,
      bedIndex: 0,
      bedVotesP1: {},
      bedVotesP2: {},
      bedMatchedItems: [],
      bedAskedIds: new Set(),
      bedBatchContext: null,
      bedActiveCategories: null,
      posePickerContext: null,
      matchedPoseNames: []
    };

    try {
      if (localStorage.getItem('ruleta_dares_v9') && !localStorage.getItem('ruleta_dares_sync_v90')) {
        if (state.customDares['4']) {
          state.customDares['4'] = state.customDares['4'].filter(d => !d.startsWith('Código en la palma:'));
        }
        ['1', '2', '3', '4'].forEach((lvl) => {
          if (!state.customDares[lvl]) state.customDares[lvl] = [];
          (DEFAULT_DARES[lvl] || []).forEach((item) => {
            if (!state.customDares[lvl].includes(item)) state.customDares[lvl].unshift(item);
          });
        });
        localStorage.setItem('ruleta_dares_v9', JSON.stringify(state.customDares));
        localStorage.setItem('ruleta_dares_sync_v90', '1');
      }
    } catch (_) {}

    // Calculate progression pace based on duration
    function updateProgressionPace() {
      if (state.hours <= 0.5) {
        state.daresPerPhase = { 1: 2, 2: 2, 3: 2, 4: 2 };
        state.totalDaresToExit = 8;
      } else if (state.hours === 1) {
        state.daresPerPhase = { 1: 6, 2: 6, 3: 4, 4: 4 };
        state.totalDaresToExit = 20;
      } else if (state.hours === 2) {
        state.daresPerPhase = { 1: 10, 2: 10, 3: 8, 4: 8 };
        state.totalDaresToExit = 36;
      } else {
        state.daresPerPhase = { 1: 12, 2: 12, 3: 10, 4: 10 };
        state.totalDaresToExit = 44;
      }
      updateTrackerUI();
    }

    function updateTrackerUI() {
      const fill = document.getElementById('phase-fill');
      const counter = document.getElementById('rounds-counter');
      const holdBtn = document.getElementById('btn-toggle-hold');
      const holdIcon = document.getElementById('hold-icon');
      const holdText = document.getElementById('hold-text');
      const modalStatus = document.getElementById('modal-hold-status');
      const modalIcon = document.getElementById('modal-hold-icon');

      const names = {
        1: { name: 'Nivel 1: Rompehielo', emoji: '🌱', color: '#21D07C' },
        2: { name: 'Nivel 2: Confianza', emoji: '✨', color: '#F5B915' },
        3: { name: 'Nivel 3: Química', emoji: '🥂', color: '#17AFEF' },
        4: { name: 'Nivel 4: Cómplices', emoji: '🌙', color: '#FE3C72' }
      };

      const cur = names[state.currentPhase] || names[1];
      const selectPill = document.getElementById('select-level-quick');
      if (selectPill) {
        selectPill.value = state.currentPhase;
      }

      if (state.isLevelLocked) {
        if (holdBtn) holdBtn.classList.add('locked');
        if (holdIcon) holdIcon.innerText = '🔒';
        if (holdText) holdText.innerText = 'Fijo';
        if (modalStatus) modalStatus.innerText = `Modo Sostenido (Fijo en Nivel ${state.currentPhase})`;
        if (modalIcon) modalIcon.innerText = '🔒';
      } else {
        if (holdBtn) holdBtn.classList.remove('locked');
        if (holdIcon) holdIcon.innerText = '🔓';
        if (holdText) holdText.innerText = 'Auto';
        if (modalStatus) modalStatus.innerText = 'Modo Dinámico (Sube con retos)';
        if (modalIcon) modalIcon.innerText = '🔓';
      }

      const curTarget = (state.daresPerPhase && state.daresPerPhase[state.currentPhase]) || 8;
      const curDone = Math.min(curTarget, (state.phaseDaresCount && state.phaseDaresCount[state.currentPhase]) || 0);
      const pct = Math.min(100, Math.round((curDone / curTarget) * 100));
      if (fill) fill.style.width = Math.max(12, pct) + '%';
      if (counter) {
        counter.innerText = `Turnos ${curDone}/${curTarget}`;
      }
      if (typeof syncRoomLockUI === 'function') syncRoomLockUI();
      updateTurnBannerUI();
      if (typeof drawWheel === 'function' && !state.isSpinning) {
        drawWheel(state.currentAngle || 0);
      }
    }

    function updateTurnBannerUI() {
      const labelEl = document.getElementById("turn-banner-label");
      const nameEl = document.getElementById("turn-banner-name");
      const nextEl = document.getElementById("turn-banner-next");
      const spinLargeBtn = document.getElementById("btn-spin-large");
      const spinCenterBtn = document.getElementById("btn-spin");

      const currentName = state.currentSpinner === 1 ? state.p1 : state.p2;
      const nextName = state.currentSpinner === 1 ? state.p2 : state.p1;
      if (typeof updateWheelSpinControls === "function") updateWheelSpinControls();
      const dp1 = document.getElementById('duel-pill-p1');
      const dp2 = document.getElementById('duel-pill-p2');
      const dn1 = document.getElementById('duel-name-p1');
      const dn2 = document.getElementById('duel-name-p2');
      if (dn1) dn1.innerText = state.p1 || 'Jugador 1';
      if (dn2) dn2.innerText = state.p2 || 'Jugador 2';
      if (dp1) dp1.classList.toggle('active', state.currentSpinner === 1);
      if (dp2) dp2.classList.toggle('active', state.currentSpinner === 2);

      if (mp && mp.active) {
        const isMyTurn = (mp.role === "host" && state.currentSpinner === 1) || (mp.role === "guest" && state.currentSpinner === 2);
        if (isMyTurn) {
          if (labelEl) labelEl.innerText = "Tu turno de girar";
          if (nameEl) nameEl.innerText = currentName + " (Tú)";
          if (nextEl) nextEl.innerText = "Toca el botón para girar la ruleta en ambas pantallas";
          if (spinLargeBtn) {
            spinLargeBtn.disabled = false;
            spinLargeBtn.innerText = "Girar ruleta";
          }
          if (spinCenterBtn) spinCenterBtn.style.pointerEvents = "auto";
        } else {
          if (labelEl) labelEl.innerText = "Turno de " + currentName;
          if (nameEl) nameEl.innerText = currentName;
          if (nextEl) nextEl.innerText = "Esperando su giro en tiempo real...";
          if (spinLargeBtn) {
            spinLargeBtn.disabled = true;
            spinLargeBtn.innerText = "Esperando a " + currentName + "...";
          }
          if (spinCenterBtn) spinCenterBtn.style.pointerEvents = "none";
        }
      } else {
        if (state.spinsCount === 0) {
          if (labelEl) labelEl.innerText = "Turno inicial";
          if (nameEl) nameEl.innerText = currentName;
          if (nextEl) nextEl.innerText = "Siguiente en lanzar: " + nextName;
        } else {
          if (labelEl) labelEl.innerText = "Tu turno de girar";
          if (nameEl) nameEl.innerText = currentName;
          if (nextEl) nextEl.innerText = "Siguiente en lanzar: " + nextName;
        }
        if (spinLargeBtn) {
          spinLargeBtn.disabled = false;
          spinLargeBtn.innerText = "Girar · " + currentName;
        }
        if (spinCenterBtn) spinCenterBtn.style.pointerEvents = "auto";
      }
    }


    const CONSENT_LEVEL_INFO = {
      3: { name: 'Nivel 3: Química', emoji: '🥂', desc: 'Retos más coquetos y de contacto. Siempre se puede pasar.' },
      4: { name: 'Nivel 4: Cómplices', emoji: '🌙', desc: 'Retos íntimos y sin filtro. Siempre se puede pasar.' }
    };

    function showLevelConsentGate(nextPhase, onDone) {
      const overlay = document.getElementById('consent-overlay');
      if (!overlay) { onDone(true); return; }
      const info = CONSENT_LEVEL_INFO[nextPhase] || { name: 'Nivel ' + nextPhase, emoji: '🔥', desc: '' };
      const first = state.currentSpinner === 2 ? 2 : 1;
      const second = first === 1 ? 2 : 1;
      const nameOf = n => (n === 1 ? state.p1 : state.p2) || ('Jugador ' + n);
      const votes = {};
      const el = id => document.getElementById(id);

      const render = (badge, emoji, title, desc, buttons) => {
        el('consent-badge').innerText = badge;
        el('consent-emoji').innerText = emoji;
        el('consent-title').innerText = title;
        el('consent-desc').innerHTML = desc;
        const box = el('consent-actions');
        box.innerHTML = '';
        buttons.forEach(b => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = b.primary ? 'btn-primary' : 'consent-btn-secondary';
          btn.innerText = b.label;
          btn.addEventListener('click', () => { sound.playTick(); sound.vibrate(18); b.onClick(); });
          box.appendChild(btn);
        });
        overlay.classList.add('open');
        if (typeof broadcastTvSnapshot === 'function') broadcastTvSnapshot();
      };

      const askVote = (voter, next) => render(
        '🔒 Voto secreto · ' + nameOf(voter),
        info.emoji,
        nameOf(voter) + ', ¿suben a ' + info.name + '?',
        info.desc + '<br><br><b>Nadie verá tu voto.</b> Solo suben si los dos dicen que sí.',
        [
          { label: '🔥 Sí, subamos', primary: true, onClick: () => { votes[voter] = true; next(); } },
          { label: '🙂 Prefiero quedarnos aquí', onClick: () => { votes[voter] = false; next(); } }
        ]
      );

      const finish = () => {
        const agreed = votes[1] === true && votes[2] === true;
        if (agreed) {
          triggerConfetti();
          sound.playSuccess();
          render('✅ Decisión mutua', info.emoji, '¡Los dos quieren! Bienvenidos a ' + info.name,
            'Recuerden: cualquiera puede pasar un reto sin explicar.',
            [{ label: 'Seguir jugando ➔', primary: true, onClick: () => { overlay.classList.remove('open'); onDone(true); if (typeof broadcastTvSnapshot === 'function') broadcastTvSnapshot(); } }]);
        } else {
          render('🤝 Decisión mutua', '🙂', 'Se quedan en el nivel actual',
            'Uno de los dos prefiere ir con calma. <b>Nadie sabe quién</b> y está perfecto.<br><br>Pueden volver a subir más adelante desde el menú de niveles.',
            [{ label: 'Seguir jugando ➔', primary: true, onClick: () => { overlay.classList.remove('open'); onDone(false); if (typeof broadcastTvSnapshot === 'function') broadcastTvSnapshot(); } }]);
        }
      };

      askVote(first, () => render(
        '📱 Pasa el celular', '🤫',
        'Voto guardado en secreto',
        'Pásale el celular a <b>' + nameOf(second) + '</b> para que vote sin ver.',
        [{ label: 'Soy ' + nameOf(second) + ' ➔ Votar', primary: true, onClick: () => askVote(second, finish) }]
      ));
    }

    function passTurnWithDrink() {
      if (state.activeTimer) clearInterval(state.activeTimer);
      const passerName = (state.currentSpinner === 1 ? state.p1 : state.p2) || ('Jugador ' + state.currentSpinner);
      sound.playTick();
      sound.vibrate([25, 25]);
      saveSession();
      advanceTurnAndShowWheel();
      const hintEl = document.getElementById('wheel-hint-caption');
      if (hintEl && !(document.getElementById('consent-overlay')?.classList.contains('open'))) {
        hintEl.innerText = '🥃 ' + passerName + ' pasó con un trago · ¡Siguiente giro!';
      }
    }


    const CHECKIN_EVERY_SPINS = 8;
    const LEVEL_LABELS = { 1: 'Nivel 1: Rompehielo', 2: 'Nivel 2: Confianza', 3: 'Nivel 3: Química', 4: 'Nivel 4: Cómplices' };

    function shouldRunCheckin() {
      if (mp && mp.active) return false;
      const spins = state.spinsCount || 0;
      if (spins <= 0) return false;
      if (typeof state.lastCheckinSpin !== 'number') state.lastCheckinSpin = 0;
      return spins - state.lastCheckinSpin >= CHECKIN_EVERY_SPINS;
    }

    function showCheckinVote(onDone) {
      const overlay = document.getElementById('consent-overlay');
      if (!overlay) { onDone(); return; }
      state.lastCheckinSpin = state.spinsCount || 0;
      const maxPhase = 4;
      const cur = state.currentPhase;
      const canUp = cur < maxPhase;
      const canDown = cur > 1;
      const first = state.currentSpinner === 2 ? 2 : 1;
      const second = first === 1 ? 2 : 1;
      const nameOf = n => (n === 1 ? state.p1 : state.p2) || ('Jugador ' + n);
      const votes = {};
      const el = id => document.getElementById(id);

      const render = (badge, emoji, title, desc, buttons) => {
        el('consent-badge').innerText = badge;
        el('consent-emoji').innerText = emoji;
        el('consent-title').innerText = title;
        el('consent-desc').innerHTML = desc;
        const box = el('consent-actions');
        box.innerHTML = '';
        buttons.forEach(b => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = b.primary ? 'btn-primary' : 'consent-btn-secondary';
          btn.innerText = b.label;
          btn.addEventListener('click', () => { sound.playTick(); sound.vibrate(18); b.onClick(); });
          box.appendChild(btn);
        });
        overlay.classList.add('open');
        if (typeof broadcastTvSnapshot === 'function') broadcastTvSnapshot();
      };

      const askVote = (voter, next) => {
        const opts = [];
        if (canUp) opts.push({ label: '🔥 Subir a ' + LEVEL_LABELS[cur + 1].split(':')[0], primary: true, onClick: () => { votes[voter] = 'up'; next(); } });
        opts.push({ label: '👍 Seguir igual', primary: !canUp, onClick: () => { votes[voter] = 'stay'; next(); } });
        if (canDown) opts.push({ label: '🙂 Bajar un nivel', onClick: () => { votes[voter] = 'down'; next(); } });
        render('🔒 ¿Cómo van? · ' + nameOf(voter), '💬',
          nameOf(voter) + ', ¿cómo te sientes con ' + LEVEL_LABELS[cur] + '?',
          '<b>Voto secreto.</b> Para subir deben querer los dos. Para bajar basta con uno.', opts);
      };

      const close = () => { overlay.classList.remove('open'); updateTrackerUI(); saveSession(); onDone(); if (typeof broadcastTvSnapshot === 'function') broadcastTvSnapshot(); };

      const finish = () => {
        const v = [votes[1], votes[2]];
        if (v.includes('down') && canDown) {
          state.currentPhase = cur - 1;
          state.isLevelLocked = true;
          render('🤝 Decisión cuidada', '🙂', 'Bajan a ' + LEVEL_LABELS[cur - 1],
            'Uno de los dos prefiere ir más suave. <b>Nadie sabe quién</b> y está perfecto.',
            [{ label: 'Seguir jugando ➔', primary: true, onClick: close }]);
        } else if (v[0] === 'up' && v[1] === 'up' && canUp) {
          state.currentPhase = cur + 1;
          triggerConfetti();
          sound.playGong();
          render('✅ Decisión mutua', '🔥', '¡Los dos quieren más! ' + LEVEL_LABELS[cur + 1],
            'Recuerden: cualquiera puede pasar un reto sin explicar.',
            [{ label: 'Seguir jugando ➔', primary: true, onClick: close }]);
        } else {
          render('👍 Todo bien', '😊', 'Siguen en ' + LEVEL_LABELS[cur],
            'Próximo chequeo en ' + CHECKIN_EVERY_SPINS + ' ruletazos.',
            [{ label: 'Seguir jugando ➔', primary: true, onClick: close }]);
        }
      };

      askVote(first, () => render('📱 Pasa el celular', '🤫', 'Voto guardado en secreto',
        'Pásale el celular a <b>' + nameOf(second) + '</b> para que vote sin ver.',
        [{ label: 'Soy ' + nameOf(second) + ' ➔ Votar', primary: true, onClick: () => askVote(second, finish) }]));
    }

    function advanceTurnAndShowWheel() {
      if (state.demoMode) {
        state.demoSpinsLeft = Math.max(0, (state.demoSpinsLeft || 0) - 1);
        if (state.demoSpinsLeft <= 0) {
          state.demoMode = false;
          showDemoCompleteModal();
          return;
        }
      }
      if (!mp.active && state.hours <= 0.5 && (state.spinsCount || 0) === 6 && !state._exprInterludeShown) {
        state._exprInterludeShown = true;
        showExprInterludePrompt();
      }
      const _n4Target = (state.daresPerPhase && state.daresPerPhase[4]) || 8;
      if (!mp.active && state.currentPhase >= 4 && !state.roomUnlocked && ((state.phaseDaresCount && state.phaseDaresCount[4]) || 0) >= _n4Target) {
        showPrivateAlert();
        return;
      }
      state.currentSpinner = state.currentSpinner === 1 ? 2 : 1;
      updateTurnBannerUI();
      showScreen('screen-wheel');
      if (shouldRunCheckin()) {
        showCheckinVote(() => { updateTurnBannerUI(); drawWheel(state.currentAngle || 0); });
      }
    }

    /* =========================================================
       ROULETTE WHEEL (Canvas 2D - 8 Equitable Slices - Tinder Colors, Casual Labels)
       ========================================================= */
    const canvas = document.getElementById('wheel-canvas');
    const hubLogoImg = new Image();
    hubLogoImg.onload = () => { if (typeof drawWheel === 'function') drawWheel(state.currentAngle || 0, wheelPhysics.highlightIdx ?? -1); };
    hubLogoImg.src = 'logo.png?v=92';
    const ctx = canvas.getContext('2d');

    function getSlices() {
      const shortAlias = (v, fb) => ((v || fb).trim().replace(/^(el|la|los|las)\s+/i, '').split(' ')[0] || fb).slice(0, 9);
      const n1 = shortAlias(state.p1, 'J1');
      const n2 = shortAlias(state.p2, 'J2');
      const hasUnaskedMatch = !mp.active && state.currentPhase >= 4 && getAllSwipeableItems().some(it => !state.bedAskedIds || !state.bedAskedIds.has(it.id));
      const isPhase4Local = !mp.active && state.currentPhase >= 4;
      const slot4 = hasUnaskedMatch
        ? { label: 'Match', type: 'match', color: '#2B1622', textColor: '#FF8DA1', icon: 'match' }
        : { label: 'Confesión', type: 'flag', color: '#1A1A22', textColor: '#F5F5F7', icon: 'spark' };
      const slot10 = isPhase4Local
        ? { label: 'Poses', type: 'poses', color: '#331223', textColor: '#FB3B5E', icon: 'poses' }
        : (hasUnaskedMatch
            ? { label: 'Match', type: 'match', color: '#2B1622', textColor: '#FF8DA1', icon: 'match' }
            : { label: 'Secreto', type: 'flag', color: '#1A1A22', textColor: '#F5F5F7', icon: 'spark' });
      return [
        { label: `Para ${n1}`, type: 'p1', color: '#C82348', textColor: '#FFFFFF', icon: 'user' },
        { label: 'Pregunta', type: 'question', color: '#1A1A22', textColor: '#F5F5F7', icon: 'chat' },
        { label: 'Reto Trago', type: 'drink', color: '#24242F', textColor: '#F5F5F7', icon: 'drink' },
        { label: `Para ${n2}`, type: 'p2', color: '#C82348', textColor: '#FFFFFF', icon: 'user' },
        slot4,
        { label: '1 Vista', type: 'photo', color: '#24242F', textColor: '#F5F5F7', icon: 'cam' },
        (state.currentPhase >= 4
          ? { label: 'WhatsApp 😈', type: 'wsp_hot', color: '#163828', textColor: '#4ADE80', icon: 'wsp' }
          : { label: 'Reto', type: 'dare', color: '#C82348', textColor: '#FFFFFF', icon: 'spark' }),
        { label: 'Incómoda 👀', type: 'awkward', color: '#2B1A2E', textColor: '#E9D5FF', icon: 'spark' },
        (state.currentPhase >= 4
          ? { label: 'Reto 🔥', type: 'dare', color: '#C82348', textColor: '#FFFFFF', icon: 'spark' }
          : { label: 'Reto Trago', type: 'drink', color: '#24242F', textColor: '#F5F5F7', icon: 'drink' }),
        (state.currentPhase >= 4
          ? { label: 'WhatsApp 😈', type: 'wsp_hot', color: '#163828', textColor: '#4ADE80', icon: 'wsp' }
          : { label: 'Reto', type: 'dare', color: '#C82348', textColor: '#FFFFFF', icon: 'spark' }),
        slot10,
        { label: 'Foto Reto', type: 'photo', color: '#24242F', textColor: '#F5F5F7', icon: 'cam' }
      ];
    }

    function drawSliceIcon(type, color) { return drawSliceIconOn(ctx, type, color); }
    function drawSliceIconOn(ctx, type, color) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = 0.88;

      if (type === 'chat') {
        ctx.beginPath();
        drawRoundRect(ctx, -14, -11, 28, 20, 6);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-6, 9);
        ctx.lineTo(-9, 15);
        ctx.lineTo(0, 9);
        ctx.stroke();
      } else if (type === 'cam') {
        ctx.beginPath();
        drawRoundRect(ctx, -15, -9, 30, 20, 5);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-7, -9);
        ctx.lineTo(-4, -14);
        ctx.lineTo(4, -14);
        ctx.lineTo(7, -9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 1, 5.5, 0, 2 * Math.PI);
        ctx.stroke();
      } else if (type === 'spark') {
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(3.5, -3.5);
        ctx.lineTo(14, 0);
        ctx.lineTo(3.5, 3.5);
        ctx.lineTo(0, 14);
        ctx.lineTo(-3.5, 3.5);
        ctx.lineTo(-14, 0);
        ctx.lineTo(-3.5, -3.5);
        ctx.closePath();
        ctx.stroke();
      } else if (type === 'drink') {
        ctx.beginPath();
        drawRoundRect(ctx, -12, -10, 17, 22, 3);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(5, -4);
        ctx.lineTo(10, -4);
        ctx.quadraticCurveTo(13, -4, 13, 0);
        ctx.lineTo(13, 4);
        ctx.quadraticCurveTo(13, 8, 10, 8);
        ctx.lineTo(5, 8);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-12, -4);
        ctx.lineTo(5, -4);
        ctx.stroke();
      } else if (type === 'poses') {
        ctx.beginPath();
        ctx.arc(-6, -7, 4, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-10, 10);
        ctx.quadraticCurveTo(-8, -1, -2, 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(6, -5, 4, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(10, 10);
        ctx.quadraticCurveTo(8, 0, 2, 3);
        ctx.stroke();
      } else if (type === 'wsp') {
        ctx.beginPath();
        ctx.arc(0, -1, 11.5, 0.22 * Math.PI, 1.88 * Math.PI);
        ctx.lineTo(11, -5);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-5, 9);
        ctx.lineTo(-11, 14);
        ctx.lineTo(-9, 6);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-4, -5);
        ctx.quadraticCurveTo(-4, 2, 4, 4);
        ctx.stroke();
      } else if (type === 'match') {
        ctx.beginPath();
        ctx.moveTo(0, 11);
        ctx.bezierCurveTo(-15, 0, -17, -12, -7, -14);
        ctx.bezierCurveTo(-2, -15, 0, -9, 0, -7);
        ctx.bezierCurveTo(0, -9, 2, -15, 7, -14);
        ctx.bezierCurveTo(17, -12, 15, 0, 0, 11);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(0, -5, 5.5, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 13, 11, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawWheel(angle, highlightIndex = -1) {
      return drawWheelOn(ctx, canvas, angle, highlightIndex);
    }
    function drawWheelOn(ctx, canvas, angle, highlightIndex = -1) {
      const slices = getSlices();
      const numSlices = slices.length;
      const arc = (2 * Math.PI) / numSlices;
      const radius = canvas.width / 2; // 480
      const centerX = radius;
      const centerY = radius;
      const wheelR = radius - 14; // 466

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (let i = 0; i < numSlices; i++) {
        const sliceAngle = angle + i * arc;
        ctx.beginPath();
        ctx.fillStyle = slices[i].color;
        ctx.moveTo(centerX, centerY);
        ctx.arc(centerX, centerY, wheelR, sliceAngle, sliceAngle + arc);
        ctx.closePath();
        ctx.fill();

        // Crisp dark slice dividers (or bright highlight on landed wedge)
        if (i === highlightIndex) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
          ctx.fill();
          ctx.lineWidth = 7;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();
        } else {
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#0D0D10';
          ctx.stroke();
        }

        // Upright tangential typography + minimal icon across the lower half-wheel
        const midAngle = sliceAngle + arc / 2;
        const uprightDown = Math.sin(midAngle) >= -0.15;

        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(midAngle);

        ctx.translate(392, 0);
        ctx.rotate(uprightDown ? -Math.PI / 2 : Math.PI / 2);

        ctx.fillStyle = slices[i].textColor;
        ctx.font = '800 28px "Plus Jakarta Sans", -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(slices[i].label, 0, 14, 178);

        ctx.translate(0, -34);
        ctx.scale(0.88, 0.88);
        drawSliceIconOn(ctx, slices[i].icon, slices[i].textColor);
        ctx.restore();
      }

      // Precision Outer Rim
      ctx.beginPath();
      ctx.arc(centerX, centerY, wheelR, 0, 2 * Math.PI);
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#2A2A35';
      ctx.stroke();

      // Inner Precision Hub Cutout + Exact RULÉT Logo Medallion
      ctx.beginPath();
      ctx.arc(centerX, centerY, 146, 0, 2 * Math.PI);
      ctx.fillStyle = '#0D0D10';
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#2A2A35';
      ctx.stroke();

      if (hubLogoImg.complete && hubLogoImg.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = 0.94;
        const logoSize = 236;
        ctx.drawImage(hubLogoImg, centerX - logoSize / 2, centerY - logoSize / 2, logoSize, logoSize);
        ctx.restore();
      }
    }

    const wheelPhysics = {
      phase: 'idle', // 'idle' | 'coast_abort' | 'spinning' | 'braked' | 'revealing'
      omega: 0,
      hasArmedSpin: false,
      brakeUsed: false,
      rafId: null,
      revealTimeout: null,
      revealLabel: '',
      highlightIdx: -1,
      lastTime: 0,
      lastTickAngle: 0,
      pointer: {
        active: false,
        id: null,
        dragging: false,
        movedDist: 0,
        startX: 0,
        startY: 0,
        lastTheta: 0,
        lastTs: 0,
        dragOmega: 0
      }
    };

    const PHYS_MIN_ARM_OMEGA = 6.5;   // rad/s mínimos para contar como lanzamiento real
    const PHYS_BRAKE_MIN_OMEGA = 5.5; // rad/s mínimos para habilitar el freno (evita frenar a paso de tortuga)
    const PHYS_TAP_LAUNCH_MIN = 11.8;
    const PHYS_TAP_LAUNCH_VAR = 2.6;
    const PHYS_TAP_BOOST = 5.8;       // impulso adicional por toque consecutivo
    const PHYS_MAX_OMEGA = 36.0;
    const PHYS_K_NATURAL = 0.95;      // giro ágil (~2.5-3.3s libre sin hacerse eterno)
    const PHYS_K_BRAKE = 5.0;         // inercia al frenar: desliza ~3 a 5 casillas según velocidad
    const PHYS_FLOOR_DRAG = 1.15;     // corte limpio al bajar de 3 rad/s para no arrastrarse
    const PHYS_STOP_OMEGA = 0.22;
    const PHYS_REVEAL_HOLD_MS = 1350; // + 500ms de transición = ~1.85s para leer qué casilla salió

    function isMyWheelTurn() {
      if (!mp || !mp.active) return true;
      return (mp.role === 'host' && state.currentSpinner === 1) || (mp.role === 'guest' && state.currentSpinner === 2);
    }

    function getPointerSliceIndex(angleVal) {
      const slices = getSlices();
      const numSlices = slices.length;
      const arc = (2 * Math.PI) / numSlices;
      const localAngle = (((Math.PI / 2 - angleVal) % (2 * Math.PI)) + (2 * Math.PI)) % (2 * Math.PI);
      return Math.floor(localAngle / arc) % numSlices;
    }

    function resetWheelPhysicsUI() {
      if (wheelPhysics.rafId) {
        cancelAnimationFrame(wheelPhysics.rafId);
        wheelPhysics.rafId = null;
      }
      if (wheelPhysics.revealTimeout) {
        clearTimeout(wheelPhysics.revealTimeout);
        wheelPhysics.revealTimeout = null;
      }
      wheelPhysics.phase = 'idle';
      wheelPhysics.omega = 0;
      wheelPhysics.hasArmedSpin = false;
      wheelPhysics.brakeUsed = false;
      wheelPhysics.revealLabel = '';
      wheelPhysics.highlightIdx = -1;
      wheelPhysics.pointer.active = false;
      wheelPhysics.pointer.dragging = false;
      state.isSpinning = false;
      updateWheelSpinControls();
    }

    function updateWheelSpinControls(customHint) {
      const idleBtn = document.getElementById('btn-spin-large');
      const activeRow = document.getElementById('wheel-cta-active');
      const boostBtn = document.getElementById('btn-spin-boost');
      const brakeBtn = document.getElementById('btn-spin-brake');
      const centerBtn = document.getElementById('btn-spin');
      const hintEl = document.getElementById('wheel-hint-caption');

      const myTurn = isMyWheelTurn();

      if (wheelPhysics.phase === 'revealing') {
        if (idleBtn) {
          idleBtn.style.display = 'block';
          idleBtn.disabled = true;
          idleBtn.classList.add('is-reveal');
          idleBtn.innerText = '🎯 Salió: ' + (wheelPhysics.revealLabel || '...');
        }
        if (activeRow) activeRow.classList.remove('active');
        if (centerBtn) {
          centerBtn.classList.add('is-braked');
          centerBtn.innerHTML = '<span>🎯</span>';
        }
        if (hintEl) {
          hintEl.innerText = '✨ Resultado listo: ' + (wheelPhysics.revealLabel || '') + ' · Abriendo reto...';
        }
        return;
      }

      const armedSpin = wheelPhysics.hasArmedSpin && (wheelPhysics.phase === 'spinning' || wheelPhysics.phase === 'braked');

      if (!armedSpin || !myTurn) {
        if (idleBtn) {
          idleBtn.style.display = 'block';
          if (myTurn) {
            idleBtn.disabled = false;
            idleBtn.classList.remove('is-reveal');
            idleBtn.innerText = 'Girar Ruleta';
          }
        }
        if (activeRow) activeRow.classList.remove('active');
        if (centerBtn) {
          centerBtn.classList.remove('is-braked');
          centerBtn.innerHTML = '<span>Girar</span>';
        }
        if (hintEl) {
          hintEl.innerText = customHint || 'Desliza la ruleta o toca varias veces · Frena calculando la inercia';
        }
        return;
      }

      if (idleBtn) { idleBtn.classList.remove('is-reveal'); idleBtn.style.display = 'none'; }
      if (activeRow) activeRow.classList.add('active');

      const isBraked = wheelPhysics.phase === 'braked' || wheelPhysics.brakeUsed;
      const absOmega = Math.abs(wheelPhysics.omega);
      const canBrakeNow = !isBraked && absOmega >= PHYS_BRAKE_MIN_OMEGA;

      if (boostBtn) {
        boostBtn.disabled = isBraked;
      }
      if (brakeBtn) {
        brakeBtn.disabled = !canBrakeNow;
        if (isBraked) {
          brakeBtn.innerText = '❄️ Frenando...';
        } else if (!canBrakeNow) {
          brakeBtn.innerText = '⌛ Casi para...';
        } else {
          brakeBtn.innerText = '🛑 Frenar';
        }
      }
      if (centerBtn) {
        centerBtn.classList.toggle('is-braked', isBraked);
        centerBtn.innerHTML = isBraked ? '<span>Freno</span>' : '<span>⚡+</span>';
      }
      if (hintEl) {
        if (isBraked) {
          hintEl.innerText = 'Deslizando por inercia...';
        } else if (!canBrakeNow) {
          hintEl.innerText = 'Velocidad baja: ya va a caer sola (o dale ⚡ +Fuerza)';
        } else {
          hintEl.innerText = 'Toca ⚡ +Fuerza para acelerar más · 🛑 Frenar desliza 3-5 casillas';
        }
      }
    }

    function ensurePhysicsLoop() {
      if (wheelPhysics.rafId) return;
      wheelPhysics.lastTime = performance.now();
      wheelPhysics.lastTickAngle = state.currentAngle || 0;

      const step = (now) => {
        const screenWheel = document.getElementById('screen-wheel');
        if (!screenWheel || !screenWheel.classList.contains('active')) {
          wheelPhysics.rafId = null;
          state.isSpinning = false;
          return;
        }

        const dt = Math.min(0.05, Math.max(0.001, (now - wheelPhysics.lastTime) / 1000));
        wheelPhysics.lastTime = now;

        if (!wheelPhysics.pointer.dragging && Math.abs(wheelPhysics.omega) > 0) {
          const k = wheelPhysics.phase === 'braked' ? PHYS_K_BRAKE : PHYS_K_NATURAL;
          wheelPhysics.omega *= Math.exp(-k * dt);
          if (wheelPhysics.phase !== 'braked' && Math.abs(wheelPhysics.omega) < 3.0) {
            const sign = wheelPhysics.omega >= 0 ? 1 : -1;
            const mag = Math.max(0, Math.abs(wheelPhysics.omega) - PHYS_FLOOR_DRAG * dt);
            wheelPhysics.omega = sign * mag;
          }

          state.currentAngle = (state.currentAngle || 0) + wheelPhysics.omega * dt;
          drawWheel(state.currentAngle);

          const arc = (2 * Math.PI) / getSlices().length;
          if (Math.abs(state.currentAngle - wheelPhysics.lastTickAngle) >= arc) {
            sound.playTick();
            sound.vibrate(wheelPhysics.phase === 'braked' ? 18 : 12);
            wheelPhysics.lastTickAngle = state.currentAngle;
          }

          if (wheelPhysics.hasArmedSpin) {
            updateWheelSpinControls();
          }

          if (Math.abs(wheelPhysics.omega) <= PHYS_STOP_OMEGA) {
            wheelPhysics.omega = 0;
            wheelPhysics.rafId = null;
            const wasArmed = wheelPhysics.hasArmedSpin;
            wheelPhysics.hasArmedSpin = false;
            wheelPhysics.brakeUsed = false;

            if (wasArmed && isMyWheelTurn()) {
              const slices = getSlices();
              const winIdx = getPointerSliceIndex(state.currentAngle);
              const winSlice = slices[winIdx];
              wheelPhysics.phase = 'revealing';
              wheelPhysics.revealLabel = winSlice ? winSlice.label : '';
              wheelPhysics.highlightIdx = winIdx;
              state.isSpinning = true;
              drawWheel(state.currentAngle, winIdx);
              sound.vibrate(55);
              updateWheelSpinControls();

              if (mp && mp.active) {
                sendMultiplayerMessage({
                  type: 'SPIN_PHYSICS',
                  action: 'land',
                  angle: state.currentAngle,
                  targetIndex: winIdx,
                  spinner: state.currentSpinner
                });
              }
              if (typeof broadcastTvPhysics === 'function') {
                broadcastTvPhysics('land', { angle: state.currentAngle, highlightIdx: winIdx, revealLabel: winSlice ? winSlice.label : '' });
              }

              wheelPhysics.revealTimeout = setTimeout(() => {
                wheelPhysics.revealTimeout = null;
                wheelPhysics.phase = 'idle';
                wheelPhysics.highlightIdx = -1;
                wheelPhysics.revealLabel = '';
                state.isSpinning = false;
                updateWheelSpinControls();
                onSpinCompleted(winSlice);
              }, PHYS_REVEAL_HOLD_MS);
            } else {
              wheelPhysics.phase = 'idle';
              state.isSpinning = false;
              updateWheelSpinControls();
            }
            return;
          }
        }

        if (wheelPhysics.pointer.dragging || Math.abs(wheelPhysics.omega) > 0) {
          wheelPhysics.rafId = requestAnimationFrame(step);
        } else {
          wheelPhysics.rafId = null;
        }
      };

      wheelPhysics.rafId = requestAnimationFrame(step);
    }

    function spinWheel() {
      if (!isMyWheelTurn()) return;
      sound.init();

      if (wheelPhysics.phase === 'braked' || wheelPhysics.phase === 'revealing') return;

      if (!wheelPhysics.hasArmedSpin || wheelPhysics.phase === 'idle' || wheelPhysics.phase === 'coast_abort') {
        const dir = wheelPhysics.omega < -0.5 ? -1 : 1;
        const launchSpeed = PHYS_TAP_LAUNCH_MIN + Math.random() * PHYS_TAP_LAUNCH_VAR;
        wheelPhysics.omega = dir * Math.max(Math.abs(wheelPhysics.omega), launchSpeed);
        wheelPhysics.hasArmedSpin = true;
        wheelPhysics.brakeUsed = false;
        wheelPhysics.phase = 'spinning';
        state.isSpinning = true;
      } else {
        // Multi-toque consecutivo: suma impulso en la dirección actual
        const dir = wheelPhysics.omega < 0 ? -1 : 1;
        const nextSpeed = Math.min(PHYS_MAX_OMEGA, Math.abs(wheelPhysics.omega) + PHYS_TAP_BOOST);
        wheelPhysics.omega = dir * nextSpeed;
      }

      sound.playTick();
      sound.vibrate(14);
      updateWheelSpinControls();
      ensurePhysicsLoop();

      if (mp && mp.active) {
        sendMultiplayerMessage({
          type: 'SPIN_PHYSICS',
          action: 'impulse',
          angle: state.currentAngle,
          omega: wheelPhysics.omega,
          spinner: state.currentSpinner
        });
      }
      if (typeof broadcastTvPhysics === 'function') {
        broadcastTvPhysics('impulse', { angle: state.currentAngle, omega: wheelPhysics.omega });
      }
    }

    function triggerWheelBrake() {
      if (!isMyWheelTurn()) return;
      if (!wheelPhysics.hasArmedSpin || wheelPhysics.phase !== 'spinning' || wheelPhysics.brakeUsed) return;
      if (Math.abs(wheelPhysics.omega) < PHYS_BRAKE_MIN_OMEGA) return;

      sound.init();
      wheelPhysics.brakeUsed = true;
      wheelPhysics.phase = 'braked';
      sound.playTick();
      sound.vibrate([25, 20, 35]);
      updateWheelSpinControls();
      ensurePhysicsLoop();

      if (mp && mp.active) {
        sendMultiplayerMessage({
          type: 'SPIN_PHYSICS',
          action: 'brake',
          angle: state.currentAngle,
          omega: wheelPhysics.omega,
          spinner: state.currentSpinner
        });
      }
      if (typeof broadcastTvPhysics === 'function') {
        broadcastTvPhysics('brake', { angle: state.currentAngle, omega: wheelPhysics.omega });
      }
    }

    function applyRemotePhysicsEvent(data) {
      sound.init();
      state.currentAngle = typeof data.angle === 'number' ? data.angle : (state.currentAngle || 0);
      drawWheel(state.currentAngle);

      if (data.action === 'impulse') {
        wheelPhysics.omega = data.omega || 12;
        wheelPhysics.phase = 'spinning';
        wheelPhysics.hasArmedSpin = false; // Solo el dueño dispara onSpinCompleted
        state.isSpinning = true;
        ensurePhysicsLoop();
      } else if (data.action === 'brake') {
        wheelPhysics.omega = data.omega || wheelPhysics.omega;
        wheelPhysics.phase = 'braked';
        wheelPhysics.brakeUsed = true;
        ensurePhysicsLoop();
      } else if (data.action === 'land') {
        resetWheelPhysicsUI();
        state.currentAngle = data.angle;
        drawWheel(state.currentAngle);
        const slices = getSlices();
        const winSlice = slices[data.targetIndex] || slices[getPointerSliceIndex(state.currentAngle)];
        onSpinCompleted(winSlice);
      }
    }

    function runSynchronizedSpin(targetIndex, extraSpins, duration) {
      state.isSpinning = true;
      sound.init();

      const slices = getSlices();
      const numSlices = slices.length;
      const arc = (2 * Math.PI) / numSlices;
      const targetAngleOnWheel = (numSlices - targetIndex - 0.5) * arc + Math.PI / 2;
      const finalAngle = extraSpins + targetAngleOnWheel;

      const startTime = performance.now();
      const startAngle = ((state.currentAngle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      let lastTickAngle = startAngle;

      function animate(time) {
        const elapsed = time - startTime;
        const progress = Math.min(1, elapsed / duration);
        const ease = 1 - Math.pow(1 - progress, 4);
        const current = startAngle + (finalAngle - startAngle) * ease;
        state.currentAngle = current;
        drawWheel(current);

        if (Math.abs(current - lastTickAngle) >= arc) {
          sound.playTick();
          sound.vibrate(14);
          lastTickAngle = current;
        }

        if (progress < 1) {
          requestAnimationFrame(animate);
        } else {
          state.isSpinning = false;
          sound.vibrate(40);
          onSpinCompleted(slices[targetIndex]);
        }
      }

      requestAnimationFrame(animate);
    }
    function onSpinCompleted(slice) {
      state.spinsCount++;
      if (state.currentPhase >= 4 && !state.roomUnlocked) {
        state.n4SpinsCount = (state.n4SpinsCount || 0) + 1;
      }
      updateTrackerUI();
      if (typeof broadcastTvSnapshot === 'function') broadcastTvSnapshot();

      if (mp.active) {
        setTimeout(() => {
          renderMultiplayerChallengeScreen(slice);
        }, 500);
      } else if (slice && slice.type === 'match') {
        setTimeout(() => {
          startRouletteMatchBatch();
        }, 500);
      } else if (slice && slice.type === 'poses') {
        setTimeout(() => {
          startRoulettePosePicker();
        }, 500);
      } else if (slice && slice.type === 'dare') {
        setTimeout(() => {
          setupDareScreen();
        }, 500);
      } else {
        setTimeout(() => {
          setupTimerScreen(slice);
        }, 500);
      }
    }

    function getComplimentChallenge(phase, actorName, targetName) {
      if (phase === 4) {
        const prompts = [
          `${actorName}: dile a ${targetName} mirando a los ojos qué parte sexual de su cuerpo te provoca más hoy y qué es lo primero que le harías.`,
          `${actorName}: confiesa al oído de ${targetName} qué detalle íntimo, sonido o movimiento suyo en la cama te prende de inmediato.`,
          `${actorName}: dile sin filtros a ${targetName} qué fantasía erótica se te cruzó hoy apenas viste cómo se ve.`,
          `${actorName}: describe en voz baja qué sabor, zona o caricia de ${targetName} tienes más ganas de recorrer despacio esta noche.`,
          `${actorName}: dale a ${targetName} un cumplido 100% sexual sobre lo que más te excita cuando están a solas sin ropa.`,
          `${actorName}: dile a ${targetName} cuál es el beso o roce erótico exacto que resume lo que quieres hacerle hoy.`
        ];
        const idx = Math.abs(state.spinsCount || 0) % prompts.length;
        return {
          emoji: '🔥',
          tag: `🔥 Cumplido Erótico · Nivel 4 (${actorName})`,
          title: `Cumplido Sexual para ${targetName}`,
          desc: prompts[idx]
        };
      }
      return {
        emoji: '✨',
        tag: `✨ Turno de ${actorName}`,
        title: `Cumplido para ${targetName}`,
        desc: `Tienes 30s para observar o indagar y decirle a ${targetName} algo sincero que te guste mucho. ¡Vale mirar detalles!`
      };
    }

    function getDrinkChallenge(phase, spinnerName, partnerName) {
      if (state.noAlcohol) {
        const sober = {
          1: { emoji: '🥤', tag: '🥤 Reto Sin Alcohol · Rompehielo', title: 'Brindis de Verdad', desc: `${spinnerName} y ${partnerName}: choquen sus bebidas y digan al mismo tiempo 1 cosa que les sorprendió del otro hoy.` },
          2: { emoji: '⚡', tag: '⚡ Reto Sin Alcohol · Confianza', title: 'Confesión al Instante', desc: `${spinnerName} y ${partnerName}: sostengan la mirada 10s, tomen un sorbo y confiesen qué pensaron al verse.` },
          3: { emoji: '✨', tag: '✨ Reto Sin Alcohol · Química', title: 'Brindis Cómplice', desc: `${spinnerName}: toma un sorbo mirándole fijo a ${partnerName} y acércate a susurrarle algo al oído.` },
          4: { emoji: '🔥', tag: '🔥 Reto Sin Alcohol · Cómplices', title: 'Sorbo y Cercanía', desc: `${spinnerName}: dale un sorbo a tu bebida mirando a ${partnerName} y termina con un beso lento de 10s.` }
        };
        return sober[phase] || sober[1];
      }
      if (phase === 1) {
        return {
          emoji: '🍺',
          tag: '🍺 Reto de Trago · Frío (Nivel 1)',
          title: 'Medio Vaso de Golpe',
          desc: `${spinnerName} y ${partnerName}: los dos toman media cerveza o medio vaso de un solo golpe al mismo tiempo.`
        };
      }
      if (phase === 2) {
        return {
          emoji: '🍻',
          tag: '🍻 Reto de Trago · Medio (Nivel 2)',
          title: 'Brindis de Gancho',
          desc: `${spinnerName} y ${partnerName}: cójanse de gancho con el brazo y tómense medio vaso o media cerveza frente a frente.`
        };
      }
      if (phase === 3) {
        return {
          emoji: '🍸',
          tag: '🍸 Reto de Trago · Química (Nivel 3)',
          title: 'Pedir un Trago Juntos',
          desc: `${spinnerName} y ${partnerName}: pídanse un trago nuevo ahora mismo y tómenselo juntos mirando el uno al otro.`
        };
      }
      return {
        emoji: '🔥',
        tag: '🔥 Reto de Trago · Hot (Nivel 4)',
        title: 'Trago de Boca a Boca',
        desc: `${spinnerName} toma un sorbo de cerveza en la boca y se lo pasa directo a ${partnerName} desde la boca.`
      };
    }

    function renderMultiplayerChallengeScreen(slice) {
      showScreen('screen-remote');
      const roundLabel = document.getElementById('remote-round-label');
      const playerLabel = document.getElementById('remote-player-label');
      const emojiEl = document.getElementById('remote-challenge-emoji');
      const titleEl = document.getElementById('remote-challenge-title');
      const descEl = document.getElementById('remote-challenge-desc');
      const btnWa = document.getElementById('btn-remote-open-wa');
      const btnPass = document.getElementById('btn-remote-pass-turn');

      const activePlayer = (slice.type === 'p1' ? 1 : (slice.type === 'p2' ? 2 : state.currentSpinner));
      const activeName = activePlayer === 1 ? state.p1 : state.p2;
      const isMyTurnToAct = (mp.role === 'host' && activePlayer === 1) || (mp.role === 'guest' && activePlayer === 2);

      let emoji = '📸';
      let title = 'Reto en Plano Cerrado';
      let desc = 'Cumple el reto con las reglas de blindaje de identidad (cero rostros ni tatuajes).';

      if (slice.type === 'p1' || slice.type === 'p2') {
        const remoteTarget = activePlayer === 1 ? state.p2 : state.p1;
        const comp = getComplimentChallenge(state.currentPhase, activeName, remoteTarget);
        emoji = comp.emoji;
        title = state.currentPhase === 4 ? comp.title : 'Cumplido Sincero / Mirada Directa';
        desc = state.currentPhase === 4
          ? comp.desc + ' (Solo texto o nota de voz caliente, cero rostros ni ubicaciones).'
          : activeName + ' debe enviar un cumplido genuino y sincero sobre algo que le fascina de su pareja. ¡Vale fijarse en detalles sutiles!';
      } else if (slice.type === 'wsp_hot') {
        emoji = '📲';
        title = 'WhatsApp Sin Censura para ' + activeName;
        desc = activeName + ' debe escribirle ahora mismo por WhatsApp la pregunta sexual más sucia, morbosa y sin filtro que tenga en la cabeza.';
      } else if (slice.type === 'awkward') {
        emoji = '👀';
        title = 'Pregunta Incómoda para ' + activeName;
        desc = activeName + ' debe responder sin rodeos o cumplir penitencia directa: ' + getRandomAwkwardQuestion();
      } else if (slice.type === 'question') {
        emoji = '💬';
        title = 'Pregunta sin Filtro';
        desc = getRandomQuestion();
      } else if (slice.type === 'flag') {
        emoji = '🙈';
        title = 'Confesión Secreta';
        desc = activeName + ' debe confesar por audio o texto un defecto real suyo que normalmente le cuesta admitir en una cita.';
      } else if (slice.type === 'photo') {
        emoji = '📸';
        const d = REMOTE_DARES[state.spinsCount % REMOTE_DARES.length];
        title = d.title;
        desc = d.desc;
      } else if (slice.type === 'drink') {
        emoji = '🍻';
        title = 'Reto de Trago en Vivo';
        desc = activeName + ' debe tomar media cerveza o medio vaso de un solo golpe ahora mismo y mandar foto o audio por WhatsApp brindando en vivo (cero rostros ni ubicaciones).';
      }

      mp.lastChallenge = { emoji, title, desc, activePlayer, activeName };

      if (roundLabel) roundLabel.innerText = 'Ronda ' + state.spinsCount + ' · En vivo';
      if (playerLabel) {
        playerLabel.innerText = isMyTurnToAct ? 'Tu turno · ' + activeName : 'Turno de ' + activeName;
      }
      if (emojiEl) emojiEl.innerText = emoji;
      if (titleEl) titleEl.innerText = title;
      if (descEl) descEl.innerText = desc;

      if (btnWa) {
        btnWa.style.display = isMyTurnToAct ? 'block' : 'none';
        btnWa.innerText = 'Enviar por WhatsApp';
      }
      if (btnPass) {
        btnPass.style.display = isMyTurnToAct ? 'block' : 'none';
        btnPass.innerText = 'Marcar cumplido';
      }

      // Hide or show waiting banner
      let waitBanner = document.getElementById('remote-partner-waiting-box');
      if (!waitBanner) {
        waitBanner = document.createElement('div');
        waitBanner.id = 'remote-partner-waiting-box';
        waitBanner.className = 'lobby-beacon';
        waitBanner.style.marginTop = '14px';
        const card = document.getElementById('remote-challenge-card');
        if (card && card.parentNode) card.parentNode.insertBefore(waitBanner, card.nextSibling);
      }

      if (isMyTurnToAct) {
        waitBanner.style.display = 'none';
      } else {
        waitBanner.style.display = 'flex';
        waitBanner.innerHTML = '<span class="live-status-dot"></span><span>Esperando que ' + activeName + ' envíe su foto o respuesta...</span>';
      }
    }

    /* =========================================================
       SCREEN NAVIGATION & FLOW
       ========================================================= */
    function showScreen(id) {
      document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
      const target = document.getElementById(id);
      if (target) target.classList.add('active');
      state.currentScreen = id;
      document.body.classList.toggle('is-setup', id === 'screen-setup');
      document.body.classList.toggle('is-wheel', id === 'screen-wheel');
      const btnHome = document.getElementById('btn-go-home');
      if (btnHome) {
        btnHome.style.display = (id === 'screen-setup') ? 'none' : 'flex';
      }
      const floatBar = document.getElementById('reactions-float-bar');
      if (floatBar) {
        const showReactions = mp.active && ['screen-wheel', 'screen-remote', 'screen-timer', 'screen-dare'].includes(id);
        floatBar.style.display = showReactions ? 'flex' : 'none';
        document.body.classList.toggle('has-reactions-bar', showReactions);
      }
      const _tBar = document.getElementById('tracker-bar');
      if (_tBar && (id === 'screen-setup' || id === 'screen-lobby' || mp.active)) _tBar.style.display = 'none';
      if (typeof saveSession === 'function') saveSession();
      if (typeof broadcastTvSnapshot === 'function') broadcastTvSnapshot();
    }

    function setTimerPanel(mode) {
      const scr = document.getElementById('screen-timer');
      if (!scr) return;
      const speak = mode === 'speak';
      ['.card-tag', '#timer-title', '.timer-circle', '#timer-desc', '#timer-judge-cue', '.btn-grid-2', '#btn-timer-skip'].forEach(sel => {
        const el = scr.querySelector(sel);
        if (el) el.style.display = speak ? '' : 'none';
      });
      document.getElementById('timer-judge-panel')?.classList.toggle('show', mode === 'judge');
      document.getElementById('timer-timeup-panel')?.classList.toggle('show', mode === 'timeup');
      state.timerPanel = mode;
    }

    function getTurnThing(type) {
      return type === 'question' ? 'su respuesta'
        : type === 'awkward' ? 'su respuesta incómoda'
        : type === 'wsp_hot' ? 'su pregunta por WhatsApp'
        : type === 'flag' ? 'su confesión'
        : type === 'photo' ? 'su foto'
        : 'su cumplido';
    }

    function showJudgePanel() {
      if (state.activeTimer) clearInterval(state.activeTimer);
      const sp = state.timerSpeaker || 'tu cita';
      const jd = state.timerJudge || 'tu cita';
      document.getElementById('judge-head').innerText = '📱 Pásale el celular a ' + jd;
      const _isAwk = state.lastSpinSlice && state.lastSpinSlice.type === 'awkward';
      document.getElementById('judge-note').innerText = _isAwk
        ? ('Regla Incómoda: cero defensa. Si ' + sp + ' evadió o mintió, va directo a Penitencia.')
        : ('Di la verdad. Si no estuvo al nivel, ' + sp + ' tendrá 40 s para defenderse.');
      document.getElementById('judge-sub').innerHTML = '<b>' + escapeHtml(jd) + '</b>, ¿te convenció ' + getTurnThing(state.lastSpinSlice && state.lastSpinSlice.type).replace('su ', 'el/la ').replace('el/la cumplido','el cumplido').replace('el/la respuesta incómoda','la respuesta incómoda').replace('el/la respuesta','la respuesta').replace('el/la confesión','la confesión').replace('el/la pregunta por WhatsApp','la pregunta por WhatsApp').replace('el/la foto','la foto') + ' de ' + escapeHtml(sp) + '?';
      setTimerPanel('judge');
      sound.playTick();
      sound.vibrate(30);
    }

    function showTimeUpPanel() {
      const sp = state.timerSpeaker || '';
      const jd = state.timerJudge || 'tu cita';
      const _isAwk = state.lastSpinSlice && state.lastSpinSlice.type === 'awkward';
      document.getElementById('timeup-head').innerText = '⏰ ¡Tiempo' + (sp ? ', ' + sp : '') + '!';
      document.getElementById('timeup-sub').innerText = _isAwk ? '¿Alcanzaste a responder sin rodeos? (Sin opción de trago)' : '¿Alcanzaste a hacerlo?';
      document.getElementById('btn-timeup-said').innerText = '✅ Sí ➔ que decida ' + jd;
      const drinkBtn = document.getElementById('btn-timeup-drink');
      if (drinkBtn) drinkBtn.style.display = _isAwk ? 'none' : '';
      setTimerPanel('timeup');
    }

    function getFlagPenaltyChance(hits) {
      if (hits <= 1) return 0;
      if (hits === 2) return 35;
      if (hits === 3) return 60;
      return 85;
    }

    function setupTimerScreen(slice) {
      state.lastSpinSlice = slice;
      state.flagExtraReason = '';
      showScreen('screen-timer');
      const tag = document.getElementById('timer-tag');
      const title = document.getElementById('timer-title');
      const desc = document.getElementById('timer-desc');
      const btnPass = document.getElementById('btn-timer-pass');
      const btnFail = document.getElementById('btn-timer-fail');
      const spinnerName = state.currentSpinner === 1 ? state.p1 : state.p2;
      const partnerName = state.currentSpinner === 1 ? state.p2 : state.p1;

      if (slice.type === 'p1' || slice.type === 'p2') {
        const actor = slice.type === 'p1' ? state.p1 : state.p2;
        const target = slice.type === 'p1' ? state.p2 : state.p1;
        const comp = getComplimentChallenge(state.currentPhase, actor, target);
        tag.innerText = comp.tag;
        title.innerText = comp.title;
        desc.innerText = comp.desc;
      } else if (slice.type === 'wsp_hot') {
        state.wspHotCount = (state.wspHotCount || 0) + 1;
        const _wspPrompts = [
          `Abre ya el chat de WhatsApp con ${partnerName} y escríbele la pregunta sexual más guarra, ordinaria y sin filtro que tengas en la cabeza. ${partnerName} la lee en silencio mirándote a los ojos.`,
          `Cero filtro y sin decir una palabra en voz alta: mándale por WhatsApp a ${partnerName} la pregunta más sucia y morbosa sobre lo que le gusta hacer en la cama. Mírense fijo mientras le llega.`,
          `Sin suavizar nada: escríbele ahora mismo por WhatsApp a ${partnerName} la duda sexual más descarada y explícita que jamás te atreverías a soltar en voz alta aquí. ${partnerName} califica si estuvo a la altura.`
        ];
        tag.innerText = `📲 WhatsApp Sin Filtro · Nivel 4`;
        title.innerText = `Escribe en WhatsApp, ${spinnerName} 😈`;
        desc.innerText = _wspPrompts[(state.wspHotCount - 1) % _wspPrompts.length];
      } else if (slice.type === 'awkward') {
        tag.innerText = `👀 Pregunta Incómoda · Nivel ${state.currentPhase}`;
        title.innerText = `Sin rodeos, ${spinnerName}`;
        desc.innerText = getRandomAwkwardQuestion();
      } else if (slice.type === 'question') {
        tag.innerText = `💬 Pregunta para ${spinnerName} (Nivel ${state.currentPhase})`;
        title.innerText = `Responde ${spinnerName}`;
        desc.innerText = getRandomQuestion();
      } else if (slice.type === 'flag') {
        state.flagHitsCount = (state.flagHitsCount || 0) + 1;
        const _redFlags = [
          'Confiesa una red flag divertida tuya que casi nadie nota en la primera cita (25s).',
          '¿Cuál es tu manía o red flag más graciosa cuando empiezas a salir con alguien? (25s).',
          'Di sin filtro una pequeña red flag tuya que hoy pondrías sobre la mesa con humor (25s).'
        ];
        tag.innerText = `🚩 Red Flag Coqueta · ${spinnerName}`;
        title.innerText = `Confesión de ${spinnerName}`;
        desc.innerText = _redFlags[(state.flagHitsCount - 1) % _redFlags.length];
      } else if (slice.type === 'photo') {
        tag.innerText = `📸 Foto Reto para ${spinnerName} (Nivel ${state.currentPhase})`;
        title.innerText = `Galería de ${spinnerName}`;
        desc.innerText = getRandomPhotoChallenge();
      } else if (slice.type === 'drink') {
        const drink = getDrinkChallenge(state.currentPhase, spinnerName, partnerName);
        tag.innerText = drink.tag;
        title.innerText = drink.title;
        desc.innerText = drink.desc;
      }

      const judgeCueEl = document.getElementById('timer-judge-cue');
      const timerJudge = (slice.type === 'p1') ? state.p2
        : (slice.type === 'p2') ? state.p1
        : (slice.type === 'drink') ? spinnerName
        : partnerName;
      if (judgeCueEl) {
        judgeCueEl.innerText = (slice.type === 'drink')
          ? `🍻 Turno de ${timerJudge}:`
          : `👀 Califica ${timerJudge}:`;
      }

      const btnTimerSkip = document.getElementById('btn-timer-skip');
      if (btnTimerSkip) {
        btnTimerSkip.style.display = (slice.type === 'drink') ? 'none' : 'block';
        btnTimerSkip.innerText = (slice.type === 'awkward')
          ? '😈 No respondo ➔ Penitencia'
          : (state.noAlcohol ? '⏭️ Paso turno' : '🥃 Paso con trago');
      }
      if (btnPass && btnFail) {
        if (slice.type === 'drink') {
          btnPass.innerText = '🍻 ¡Trago cumplido!';
          btnFail.innerText = '😅 Paso ➔ Penitencia';
        } else if ((slice.type === 'p1' || slice.type === 'p2') && state.currentPhase === 4) {
          btnPass.innerText = '✅ ¡Me convenció!';
          btnFail.innerText = '😈 Muy tibio ➔ Defensa';
        } else {
          btnPass.innerText = '✅ ¡Me convenció!';
          btnFail.innerText = '🤨 Dudoso ➔ Defender (40 s)';
        }
      }

      setTimerPanel('speak');
      if (btnTimerSkip) btnTimerSkip.style.display = (slice.type === 'drink') ? 'none' : '';
      const speaker = (slice.type === 'p1') ? state.p1 : (slice.type === 'p2') ? state.p2 : spinnerName;
      state.timerSpeaker = speaker;
      state.timerJudge = (speaker === state.p1) ? state.p2 : state.p1;
      if (slice.type !== 'drink') {
        if (judgeCueEl) judgeCueEl.innerText = (slice.type === 'wsp_hot' ? '📲 Escribe ' : '🎤 Habla ') + speaker + ' · luego decide ' + state.timerJudge;
        if (btnPass) btnPass.innerText = (slice.type === 'wsp_hot' ? '📲 ¡Enviado! ➔ que lea ' : '✅ Listo ➔ que decida ') + state.timerJudge;
        if (btnFail) btnFail.style.display = 'none';
        if (btnPass && btnPass.parentElement) btnPass.parentElement.style.gridTemplateColumns = '1fr';
      } else if (btnFail) {
        btnFail.style.display = '';
        if (btnPass && btnPass.parentElement) btnPass.parentElement.style.gridTemplateColumns = '';
      }

      const _timerSecs = (slice.type === 'wsp_hot') ? 45 : ((slice.type === 'flag' || slice.type === 'awkward') ? 25 : 30);
      startCountdown('timer-circle-progress', 'timer-number', _timerSecs, () => {
        sound.playBuzzer();
        sound.vibrate(80);
        if (state.lastSpinSlice && state.lastSpinSlice.type !== 'drink' && state.timerPanel === 'speak') showTimeUpPanel();
      });
    }

    function getRandomPhotoChallenge() {
      const list = PHOTO_CHALLENGES[state.currentPhase] || PHOTO_CHALLENGES[1];
      const available = list.filter(p => !state.usedPhotos.has(p));
      let chosen = '';
      if (available.length > 0) {
        chosen = available[Math.floor(Math.random() * available.length)];
        state.usedPhotos.add(chosen);
      } else {
        list.forEach(p => state.usedPhotos.delete(p));
        chosen = list[Math.floor(Math.random() * list.length)];
        state.usedPhotos.add(chosen);
      }
      return chosen;
    }

    // Dynamic Generators & Evergreen Recycling
    function generateDynamicQuestion(phase) {
      const evergreens = EVERGREEN_QUESTIONS[phase] || EVERGREEN_QUESTIONS[1];
      const pool = (phase <= 2)
        ? evergreens.concat(_DECODED_DB.funnyDilemmas || [])
        : evergreens.concat(_DECODED_DB.spicyDilemmas || []);
      const unused = pool.filter(q => !state.usedQuestions.has(q));
      const src = unused.length > 0 ? unused : pool;
      const picked = src[Math.floor(Math.random() * src.length)] || evergreens[0];
      state.usedQuestions.add(picked);
      return picked;
    }

    function generateDynamicDare(phase) {
      const list = AI_EXTRA_DARES[phase] || AI_EXTRA_DARES[1];
      const available = list.filter(d => !state.usedAiDares.has(d));

      let chosen = '';
      if (available.length > 0) {
        chosen = available[Math.floor(Math.random() * available.length)];
        state.usedAiDares.add(chosen);
      } else {
        // Si ya jugaron hasta todas las de la IA de este nivel, reinicia el pool de IA de este nivel
        list.forEach(d => state.usedAiDares.delete(d));
        chosen = list[Math.floor(Math.random() * list.length)];
        state.usedAiDares.add(chosen);
      }
      return chosen;
    }

    function getRandomAwkwardQuestion() {
      const list = (AWKWARD_QUESTIONS && (AWKWARD_QUESTIONS[state.currentPhase] || AWKWARD_QUESTIONS[1])) || [];
      if (!state.usedAwkward) state.usedAwkward = new Set();
      let available = list.filter(q => !state.usedAwkward.has(q));
      if (available.length === 0) {
        list.forEach(q => state.usedAwkward.delete(q));
        available = list.slice();
      }
      const chosen = available[Math.floor(Math.random() * available.length)] || '';
      state.usedAwkward.add(chosen);
      return `"${chosen}"`;
    }

    function getRandomQuestion() {
      const list = DEFAULT_QUESTIONS[state.currentPhase] || DEFAULT_QUESTIONS[1];
      const available = list.filter(q => !state.usedQuestions.has(q));
      
      let selected = '';
      if (available.length > 0) {
        selected = available[Math.floor(Math.random() * available.length)];
        state.usedQuestions.add(selected);
      } else {
        selected = generateDynamicQuestion(state.currentPhase);
      }
      return `"${selected}"`;
    }

    function startCountdown(circleId, numberId, seconds, onFinish) {
      state.tvTimerSeconds = seconds;
      state.tvTimerStartedAt = Date.now();
      if (typeof broadcastTvSnapshot === 'function') broadcastTvSnapshot();
      if (state.activeTimer) clearInterval(state.activeTimer);

      const circle = document.getElementById(circleId);
      const number = document.getElementById(numberId);
      const totalOffset = 251.2;

      let remaining = seconds;
      number.innerText = remaining;
      circle.style.strokeDashoffset = '0';

      const interval = 1000;
      const start = Date.now();

      state.activeTimer = setInterval(() => {
        const passed = Math.floor((Date.now() - start) / 1000);
        remaining = Math.max(0, seconds - passed);
        number.innerText = remaining;

        const progress = (seconds - remaining) / seconds;
        circle.style.strokeDashoffset = progress * totalOffset;

        if (remaining > 0 && remaining <= 3) {
          sound.playTick();
          sound.vibrate(20);
        }

        if (remaining <= 0) {
          clearInterval(state.activeTimer);
          state.activeTimer = null;
          if (onFinish) onFinish();
        }
      }, 100);
    }

    function setupDefenseScreen() {
      showScreen('screen-defense');
      const sl = state.lastSpinSlice;
      const partnerName = state.currentSpinner === 1 ? state.p2 : state.p1;
      const judge = (sl && sl.type === 'p1') ? state.p2 : (sl && sl.type === 'p2') ? state.p1 : partnerName;
      const defJudge = document.getElementById('defense-judge-cue');
      const spk = state.timerSpeaker || (judge === state.p1 ? state.p2 : state.p1);
      if (defJudge) defJudge.innerText = '👀 Decide ' + judge;
      const dT = document.getElementById('defense-title');
      if (dT) dT.innerText = spk + ', defiéndelo';
      const dD = document.getElementById('defense-desc');
      if (dD) dD.innerHTML = '<span>Tienes 40 s para convencer a <b>' + judge + '</b>. Si no lo logras: <b>penitencia</b>.</span>';
      startCountdown('defense-circle-progress', 'defense-number', 40, () => {
        sound.playBuzzer();
        sound.vibrate(80);
        const dj = document.getElementById('defense-judge-cue');
        if (dj) dj.innerText = '⏰ Tiempo · ' + judge + ', ¿te convenció?';
      });
    }

    function setupDareScreen() {
      showScreen('screen-dare');
      const phaseTag = document.getElementById('dare-phase-tag');
      const dareText = document.getElementById('dare-text');

      const phaseNames = {
        1: '🌱 Nivel 1: Rompehielo',
        2: '✨ Nivel 2: Confianza',
        3: '🥂 Nivel 3: Química',
        4: '🌙 Nivel 4: Cómplices'
      };

      const chosenDare = getRandomDare();
      phaseTag.innerText = state.flagExtraReason || (phaseNames[state.currentPhase] || '🌱 Nivel 1: Rompehielo');
      state.flagExtraReason = '';
      dareText.innerText = chosenDare;

      updateTrackerUI();
      sound.playBuzzer();
      sound.vibrate([40, 30, 40]);
    }

    function getRandomDare() {
      // 1. Primero se juegan 100% las penitencias personalizadas en este nivel
      const list = (state.customDares[state.currentPhase] || state.customDares[1]).filter(d => d !== 'ALERTA_PRIVADA');
      const available = list.filter(d => !state.usedDares.has(d));
      
      let chosen = '';
      if (available.length > 0) {
        const priority = (Number(state.currentPhase) === 4)
          ? available.find(d => d.startsWith('Deseo en las palmas'))
          : (Number(state.currentPhase) === 3 ? available.find(d => d.startsWith('📸 Foto-multa de novios')) : null);
        chosen = priority || available[Math.floor(Math.random() * available.length)];
        state.usedDares.add(chosen);
        state.lastDareWasAI = false;
      } else {
        // 2. Solo cuando ya se jugaron TODAS las tuyas de este nivel, entran las nuevas de la IA
        chosen = generateDynamicDare(state.currentPhase);
        state.lastDareWasAI = true;
      }

      return chosen;
    }

    try { localStorage.removeItem('rulet_room_unlocked_v1'); } catch (_) {}
    function isRoomModeUnlocked() {
      return true;
    }
    function syncRoomLockUI() {
      const card = document.getElementById('card-mode-room');
      const badge = document.getElementById('room-mode-badge');
      const desc = document.getElementById('room-mode-desc');
      const hint = document.getElementById('room-lock-hint');
      const mLabel = document.getElementById('modal-room-label');
      if (card) card.classList.remove('room-locked');
      if (badge) badge.innerText = 'Privado';
      if (desc) desc.innerText = 'Escáner secreto de coincidencias y ruleta íntima.';
      if (hint) hint.classList.remove('show');
      if (mLabel) mLabel.innerText = '🔥 Pareja / En Casa (Privado)';

      const n4Wrap = document.getElementById('n4-manual-lock-wrap');
      const n4BtnLbl = document.getElementById('n4-lock-btn-label');
      const n4LaunchBtn = document.getElementById('btn-launch-cierre-now');
      if (n4Wrap) {
        n4Wrap.style.display = (state.gameStarted && state.currentPhase >= 4) ? 'block' : 'none';
      }
      if (n4BtnLbl) {
        n4BtnLbl.innerText = unlocked
          ? '🔓 Candado Cierre & Swipes: ABIERTO'
          : '🔒 Candado Cierre & Swipes: CERRADO';
      }
      if (n4LaunchBtn) {
        n4LaunchBtn.style.display = (unlocked && state.gameStarted && state.currentPhase >= 4) ? 'flex' : 'none';
      }
    }
    function unlockRoomMode() {
      state.roomUnlocked = true;
      syncRoomLockUI();
    }
    function lockRoomMode() {
      state.roomUnlocked = false;
      syncRoomLockUI();
    }
    function triggerLockedRoomFeedback() {
      sound.playBuzzer();
      sound.vibrate([30, 40, 30]);
      const card = document.getElementById('card-mode-room');
      const hint = document.getElementById('room-lock-hint');
      if (card) {
        card.classList.remove('shake');
        void card.offsetWidth;
        card.classList.add('shake');
      }
      if (hint) hint.classList.add('show');
    }

    function showPrivateAlert() {
      unlockRoomMode();
      showScreen('screen-private-alert');
      sound.playGong();
      sound.vibrate([100, 50, 100, 50, 200]);
      document.getElementById('vote-step-1').style.display = 'block';
      document.getElementById('vote-step-2').style.display = 'none';
      document.getElementById('vote-step-3').style.display = 'none';
      const stepSuccess = document.getElementById('vote-match-success');
      const stepFail = document.getElementById('vote-match-fail');
      if (stepSuccess) stepSuccess.style.display = 'none';
      if (stepFail) stepFail.style.display = 'none';
    }

    /* =========================================================
       CUSTOM DARES MANAGEMENT
       ========================================================= */
    function renderCustomDaresList() {
      const container = document.getElementById('custom-dares-container');
      const countEl = document.getElementById('count-dares');
      container.innerHTML = '';

      let total = 0;
      for (let phase = 1; phase <= 4; phase++) {
        const items = state.customDares[phase] || [];
        items.forEach((text, idx) => {
          if (text === 'ALERTA_PRIVADA') return;
          total++;
          const div = document.createElement('div');
          div.className = 'dare-item';
          div.innerHTML = `
            <div>
              <span class="badge badge-fase${phase}">N${phase}</span>
              <span>${escapeHtml(text)}</span>
            </div>
            <button class="custom-dare-del" aria-label="Eliminar reto" style="background:none; border:none; color:#fb7185; font-size:16px; cursor:pointer;">✕</button>
          `;
          div.querySelector('.custom-dare-del').addEventListener('click', () => window.deleteCustomDare(phase, idx));
          container.appendChild(div);
        });
      }
      countEl.innerText = total;
    }

    window.deleteCustomDare = function(phase, idx) {
      state.customDares[phase].splice(idx, 1);
      localStorage.setItem('ruleta_dares_v9', JSON.stringify(state.customDares));
      renderCustomDaresList();
      updateTrackerUI();
    };

    
    /* =========================================================
       SESSION PERSISTENCE ENGINE (Survives Reloads/Updates - Cleared on App Close)
       ========================================================= */
    function saveSession() {
      try {
        if (!state.gameStarted) {
          sessionStorage.removeItem('rulet_active_session_v1');
          return;
        }
        const sessionData = {
          timestamp: Date.now(),
          gameStarted: state.gameStarted,
          gameMode: state.gameMode || 'bar',
          roomUnlocked: !!state.roomUnlocked,
          generatedInviteUrl: state.generatedInviteUrl || '',
          currentScreen: state.currentScreen || 'screen-wheel',
          p1: state.p1,
          p2: state.p2,
          hours: state.hours,
          spinsCount: state.spinsCount,
          n4SpinsCount: state.n4SpinsCount || 0,
          flagHitsCount: state.flagHitsCount || 0,
          daresCompleted: state.daresCompleted,
          phaseDaresCount: state.phaseDaresCount,
          daresPerPhase: state.daresPerPhase,
        lastCheckinSpin: state.lastCheckinSpin || 0,
          totalDaresToExit: state.totalDaresToExit,
          currentPhase: state.currentPhase,
          currentSpinner: state.currentSpinner,
          isLevelLocked: state.isLevelLocked,
          usedQuestions: Array.from(state.usedQuestions || []),
          usedAwkward: Array.from(state.usedAwkward || []),
          usedDares: Array.from(state.usedDares || []),
          usedAiDares: Array.from(state.usedAiDares || []),
          usedPhotos: Array.from(state.usedPhotos || []),
          // Bed menu selections
          bedStageMode: state.bedStageMode || 'select_p2',
          bedCatIdx: state.bedCatIdx || 0,
          bedAskedIds: Array.from(state.bedAskedIds || []),
          bedSelectedIds: {
            1: Array.from(state.bedSelectedIds ? state.bedSelectedIds[1] : []),
            2: Array.from(state.bedSelectedIds ? state.bedSelectedIds[2] : [])
          },
          bedLimitIds: {
            1: Array.from(state.bedLimitIds ? state.bedLimitIds[1] : []),
            2: Array.from(state.bedLimitIds ? state.bedLimitIds[2] : [])
          },
          bedCustomDislike: state.bedCustomDislike || { 1: '', 2: '' },
          remote: state.remote || { round: 1, turnPlayer: 2, dareIdx: 0, v1: null, v2: null },
          mp: { active: mp.active, role: mp.role, room: mp.room }
        };
        sessionStorage.setItem('rulet_active_session_v1', JSON.stringify(sessionData));
      } catch (e) {}
    }

    function restoreSession() {
      try {
        const raw = sessionStorage.getItem('rulet_active_session_v1');
        if (!raw) return false;
        const data = JSON.parse(raw);
        if (!data || !data.gameStarted) return false;

        // Auto-expire if session is older than 8 hours (stale session from another day)
        if (Date.now() - (data.timestamp || 0) > 8 * 60 * 60 * 1000) {
          sessionStorage.removeItem('rulet_active_session_v1');
          return false;
        }

        state.gameStarted = true;
        state.roomUnlocked = !!data.roomUnlocked;
        state.gameMode = data.gameMode === 'room' ? 'room' : 'bar';
        syncRoomLockUI();
        state.generatedInviteUrl = data.generatedInviteUrl || '';
        state.p1 = cleanName(data.p1, 'Jugador 1');
        state.p2 = cleanName(data.p2, 'Jugador 2');
        state.hours = data.hours || 2;
        state.spinsCount = data.spinsCount || 0;
        state.n4SpinsCount = data.n4SpinsCount || 0;
        state.flagHitsCount = data.flagHitsCount || 0;
        state.daresCompleted = data.daresCompleted || 0;
        state.phaseDaresCount = data.phaseDaresCount || { 1: 0, 2: 0, 3: 0, 4: 0 };
        state.daresPerPhase = data.daresPerPhase || { 1: 10, 2: 10, 3: 8, 4: 8 };
        state.lastCheckinSpin = data.lastCheckinSpin || 0;
        state.totalDaresToExit = data.totalDaresToExit || 36;
        state.currentPhase = data.currentPhase || 1;
        state.currentSpinner = data.currentSpinner || 1;
        state.isLevelLocked = (data.isLevelLocked !== undefined) ? data.isLevelLocked : true;

        state.usedQuestions = new Set(data.usedQuestions || []);
        state.usedAwkward = new Set(data.usedAwkward || []);
        state.usedDares = new Set(data.usedDares || []);
        state.usedAiDares = new Set(data.usedAiDares || []);
        state.usedPhotos = new Set(data.usedPhotos || []);

        if (data.bedStageMode) state.bedStageMode = data.bedStageMode;
        if (data.bedCatIdx !== undefined) state.bedCatIdx = data.bedCatIdx;
        state.bedAskedIds = new Set(data.bedAskedIds || []);
        if (data.bedSelectedIds) {
          state.bedSelectedIds = {
            1: new Set(data.bedSelectedIds[1] || []),
            2: new Set(data.bedSelectedIds[2] || [])
          };
        }
        if (data.bedLimitIds) {
          state.bedLimitIds = {
            1: new Set(data.bedLimitIds[1] || []),
            2: new Set(data.bedLimitIds[2] || [])
          };
        }
        if (data.bedCustomDislike) state.bedCustomDislike = data.bedCustomDislike;
        if (data.remote) state.remote = data.remote;
        if (data.mp && data.mp.active) {
          mp.active = true;
          mp.role = data.mp.role;
          mp.room = data.mp.room;
          initMultiplayer(mp.room, mp.role);
        }

        // Restore DOM inputs
        const inP1 = document.getElementById('input-p1');
        const inP2 = document.getElementById('input-p2');
        const modP1 = document.getElementById('modal-p1');
        const modP2 = document.getElementById('modal-p2');
        if (inP1) inP1.value = state.p1;
        if (inP2) inP2.value = state.p2;
        if (modP1) modP1.value = state.p1;
        if (modP2) modP2.value = state.p2;

        const trackerBar = document.getElementById('tracker-bar');
        if (trackerBar) trackerBar.style.display = 'flex';

        updateTrackerUI();
        drawWheel(state.currentAngle || 0);

        // Restore screen
        const targetScreen = data.currentScreen || 'screen-wheel';
        state.currentScreen = targetScreen;

        if (targetScreen === 'screen-bed-swipes') {
          showScreen('screen-bed-swipes');
          hideAllBedSteps();
          if (['select_p2', 'select_p1', 'async_select_p1', 'async_select_p2'].includes(state.bedStageMode)) {
            const stepWrite = document.getElementById('bed-step-write');
            if (stepWrite) stepWrite.style.display = 'block';
            if (typeof renderBedCategoryStep === 'function') renderBedCategoryStep();
          } else if (state.bedStageMode === 'handoff_to_select_p1') {
            const stepHandoff = document.getElementById('bed-step-handoff');
            if (stepHandoff) {
              stepHandoff.style.display = 'block';
              document.getElementById('bed-handoff-title').innerText = `¡Listo el turno de ${state.p2}!`;
              document.getElementById('bed-handoff-desc').innerHTML = `Tus fetiches quedaron guardados en secreto.<br><br>Ahora pásale el celular a <b>${escapeHtml(state.p1)}</b> para que elija los suyos y se revele de inmediato <b>El Menú de Esta Noche</b>.`;
              document.getElementById('btn-bed-handoff-next').innerText = `🔥 SOY ${state.p1.toUpperCase()} ➔ ELEGIR MIS FETICHES`;
            }
          } else if (state.bedStageMode === 'async_share_link') {
            const stepShare = document.getElementById('bed-step-async-share');
            if (stepShare) stepShare.style.display = 'block';
          } else if (state.bedStageMode === 'results') {
            if (typeof renderBedMenuResults === 'function') renderBedMenuResults();
          } else {
            const stepIntro = document.getElementById('bed-step-intro');
            if (stepIntro) stepIntro.style.display = 'block';
          }
        } else if (targetScreen === 'screen-remote') {
          showScreen('screen-remote');
          if (typeof renderRemoteDare === 'function') renderRemoteDare();
        } else if (['screen-timer', 'screen-dare', 'screen-defense', 'screen-private-alert'].includes(targetScreen)) {
          showScreen('screen-wheel');
        } else if (targetScreen && document.getElementById(targetScreen)) {
          showScreen(targetScreen);
        } else {
          showScreen('screen-wheel');
        }

        return true;
      } catch (e) {
        return false;
      }
    }

    function resetGameSession() {
      try { sessionStorage.removeItem('rulet_active_session_v1'); } catch (_) {}
      try { if (typeof wheelPhysics !== 'undefined' && wheelPhysics && wheelPhysics.rafId) { cancelAnimationFrame(wheelPhysics.rafId); wheelPhysics.rafId = null; } } catch (_) {}
      try { if (state.rafId) cancelAnimationFrame(state.rafId); state.rafId = null; } catch (_) {}
      try { if (state.activeTimer) clearInterval(state.activeTimer); state.activeTimer = null; } catch (_) {}
      try { if (state.revealTimeout) clearTimeout(state.revealTimeout); state.revealTimeout = null; } catch (_) {}
      state.isSpinning = false;
      state.demoMode = false;
      document.querySelectorAll('.modal-backdrop.open:not(#modal-age-gate), .modal-overlay.open, .modal.open').forEach(m => m.classList.remove('open'));
      state.gameStarted = false;
      state.roomUnlocked = false;
      state.gameMode = 'bar';
      state.currentScreen = 'screen-setup';
      document.querySelectorAll('.mode-card-btn').forEach(c => c.classList.toggle('selected', c.dataset.mode === 'bar'));
      const durGroup = document.getElementById('setup-duration-group');
      const btnText = document.getElementById('btn-start-game-text');
      const btnRoomWheel = document.getElementById('btn-start-room-wheel');
      if (durGroup) durGroup.style.display = 'block';
      if (btnText) btnText.innerText = 'Empezar Primera Cita';
      if (btnRoomWheel) btnRoomWheel.style.display = 'none';
      syncRoomLockUI();
      state.spinsCount = 0;
      state.n4SpinsCount = 0;
      state.flagHitsCount = 0;
      state.daresCompleted = 0;
      state.phaseDaresCount = { 1: 0, 2: 0, 3: 0, 4: 0 };
      state.currentPhase = 1;
      state.currentSpinner = 1;
      state.usedQuestions.clear();
      if (state.usedAwkward) state.usedAwkward.clear();
      state.usedDares.clear();
      state.usedAiDares.clear();
      state.usedPhotos.clear();
      state.bedStageMode = 'select_p2';
      state.bedCatIdx = 0;
      resetBedMatchProgress();
      const trackerBar = document.getElementById('tracker-bar');
      if (trackerBar) trackerBar.style.display = 'none';
      showScreen('screen-setup');
      sound.playSuccess();
    }

    window.addEventListener('beforeunload', () => {
      saveSession();
    });

    /* =========================================================
       DOM LISTENERS & BUTTONS
       ========================================================= */
    state.gameMode = 'bar'; // 'bar' | 'room' | 'async' | 'async_guest'

    document.querySelectorAll('.duration-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.duration-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        state.hours = parseFloat(btn.dataset.hours);
        updateProgressionPace();
      });
    });

    document.querySelectorAll('.mode-card-btn').forEach(card => {
      card.addEventListener('click', () => {
        if (card.dataset.mode === 'room' && !isRoomModeUnlocked()) {
          triggerLockedRoomFeedback();
          return;
        }
        document.querySelectorAll('.mode-card-btn').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        state.gameMode = card.dataset.mode;
        sound.playTick();
        sound.vibrate(15);

        const durGroup = document.getElementById('setup-duration-group');
        const btnText = document.getElementById('btn-start-game-text');
        const btnRoomWheel = document.getElementById('btn-start-room-wheel');

        if (state.gameMode === 'bar') {
          if (durGroup) durGroup.style.display = 'block';
          if (btnText) btnText.innerText = 'Empezar Primera Cita';
          if (btnRoomWheel) btnRoomWheel.style.display = 'none';
          document.getElementById('btn-start-game')?.click();
        } else if (state.gameMode === 'room' && !isRoomModeUnlocked()) { state.gameMode = 'bar'; triggerLockedRoomFeedback(); return; }
      if (state.gameMode === 'room') {
          if (durGroup) durGroup.style.display = 'none';
          if (btnText) btnText.innerText = 'Ir al Escáner de Deseos';
          if (btnRoomWheel) btnRoomWheel.style.display = 'block';
        } else if (state.gameMode === 'async') {
          if (durGroup) durGroup.style.display = 'none';
          if (btnText) btnText.innerText = 'Crear sala en vivo';
          if (btnRoomWheel) btnRoomWheel.style.display = 'none';
        }
      });
    });

    function syncNamesFromInputs() {
      state.p1 = cleanName(document.getElementById('input-p1').value, 'Persona 1');
      state.p2 = cleanName(document.getElementById('input-p2').value, 'Persona 2');
      const mp1 = document.getElementById('modal-p1');
      const mp2 = document.getElementById('modal-p2');
      if (mp1) mp1.value = state.p1;
      if (mp2) mp2.value = state.p2;
    }

    function resetBedMatchProgress() {
      state.bedStageMode = 'select_p2';
      state.bedCatIdx = 0;
      state.bedSelectedIds = { 1: new Set(), 2: new Set() };
      state.bedLimitIds = { 1: new Set(), 2: new Set() };
      state.bedAskedIds = new Set();
      state.bedCustomDislike = { 1: '', 2: '' };
      state.bedBatchContext = null;
      state.bedActiveCategories = null;
      state.posePickerContext = null;
      state.matchedPoseNames = [];
    }

    document.getElementById('btn-start-game').addEventListener('click', () => {
      resetBedMatchProgress();
      sound.init();
      sound.playSuccess();
      syncNamesFromInputs();

      if (state.gameMode === 'room') {
        // Directo al Escáner de Deseos en 1 celular
        state.gameStarted = true;
        state.currentPhase = 4;
        showBedSwipesScreen();
        return;
      }

      if (state.gameMode === 'async') {
        state.gameStarted = true;
        const roomCode = generateRoomCode();
        mp.active = true;
        mp.role = 'host';
        mp.room = roomCode;

        showScreen('screen-lobby');
        document.getElementById('lobby-host-view').style.display = 'block';
        document.getElementById('lobby-guest-view').style.display = 'none';
        document.getElementById('lobby-room-code').innerText = roomCode;
        document.getElementById('lobby-beacon-text').innerText = 'Esperando que ' + state.p2 + ' se conecte...';

        initMultiplayer(roomCode, 'host');
        return;
      }

      // Modo Bar (Niveles 1 al 4 en mesa)
      updateProgressionPace();
      state.currentPhase = 1;
      state.isLevelLocked = false;
      state.currentSpinner = Math.random() < 0.5 ? 1 : 2;
      state.gameStarted = true;
      document.getElementById('tracker-bar').style.display = 'flex';
      updateTrackerUI();
      drawWheel(state.currentAngle);
      showScreen('screen-wheel');
    });

    const btnStartRoomWheel = document.getElementById('btn-start-room-wheel');
    if (btnStartRoomWheel) {
      btnStartRoomWheel.addEventListener('click', () => {
        sound.init();
        sound.playSuccess();
        syncNamesFromInputs();
        resetBedMatchProgress();
        state.currentPhase = 3; // Empieza directo en Nivel 3 (Química) hacia Nivel 4 (Cómplices)
        state.isLevelLocked = false;
        state.currentSpinner = Math.random() < 0.5 ? 1 : 2;
        state.gameStarted = true;
        document.getElementById('tracker-bar').style.display = 'flex';
        updateTrackerUI();
        drawWheel(state.currentAngle);
        showScreen('screen-wheel');
      });
    }

    // Permitir alternar manualmente quién lanza tocando el banner superior
    const turnBannerCard = document.getElementById('turn-banner-card');
    if (turnBannerCard) {
      turnBannerCard.addEventListener('click', () => {
        state.currentSpinner = state.currentSpinner === 1 ? 2 : 1;
        sound.playTick();
        sound.vibrate(20);
        updateTurnBannerUI();
      });
    }

    document.getElementById('btn-spin').addEventListener('click', (e) => {
      e.stopPropagation();
      spinWheel();
    });
    document.getElementById('btn-spin-large').addEventListener('click', spinWheel);
    const boostBtnEl = document.getElementById('btn-spin-boost');
    if (boostBtnEl) boostBtnEl.addEventListener('click', spinWheel);
    const brakeBtnEl = document.getElementById('btn-spin-brake');
    if (brakeBtnEl) brakeBtnEl.addEventListener('click', triggerWheelBrake);

    (function initWheelPointerPhysics() {
      const wheelEl = document.getElementById('wheel-canvas');
      if (!wheelEl) return;

      const getWheelTheta = (clientX, clientY) => {
        const rect = wheelEl.getBoundingClientRect();
        return Math.atan2(clientY - (rect.top + rect.height / 2), clientX - (rect.left + rect.width / 2));
      };

      const normalizeDelta = (d) => {
        while (d > Math.PI) d -= 2 * Math.PI;
        while (d < -Math.PI) d += 2 * Math.PI;
        return d;
      };

      wheelEl.addEventListener('pointerdown', (e) => {
        if (!isMyWheelTurn() || wheelPhysics.phase === 'braked' || wheelPhysics.phase === 'revealing') return;
        sound.init();
        if (wheelEl.setPointerCapture) {
          try { wheelEl.setPointerCapture(e.pointerId); } catch (_) {}
        }
        const p = wheelPhysics.pointer;
        p.active = true;
        p.id = e.pointerId;
        p.dragging = false;
        p.movedDist = 0;
        p.startX = e.clientX;
        p.startY = e.clientY;
        p.lastTheta = getWheelTheta(e.clientX, e.clientY);
        p.lastTs = performance.now();
        p.dragOmega = wheelPhysics.omega;
      });

      wheelEl.addEventListener('pointermove', (e) => {
        const p = wheelPhysics.pointer;
        if (!p.active || e.pointerId !== p.id || wheelPhysics.phase === 'braked' || wheelPhysics.phase === 'revealing') return;

        const dist = Math.hypot(e.clientX - p.startX, e.clientY - p.startY);
        p.movedDist = Math.max(p.movedDist, dist);
        if (!p.dragging && dist < 8) return;

        p.dragging = true;
        const now = performance.now();
        const dt = Math.max(0.004, (now - p.lastTs) / 1000);
        const theta = getWheelTheta(e.clientX, e.clientY);
        const dTheta = normalizeDelta(theta - p.lastTheta);
        const instOmega = Math.max(-PHYS_MAX_OMEGA, Math.min(PHYS_MAX_OMEGA, dTheta / dt));

        // Anti-cheat: si ya hay un giro lanzado, arrastrar no puede frenar la ruleta con el dedo
        if (wheelPhysics.hasArmedSpin) {
          if (Math.abs(instOmega) > Math.abs(wheelPhysics.omega)) {
            wheelPhysics.omega = instOmega;
            state.currentAngle = (state.currentAngle || 0) + dTheta;
          }
        } else {
          state.currentAngle = (state.currentAngle || 0) + dTheta;
        }

        p.dragOmega = wheelPhysics.hasArmedSpin
          ? (Math.abs(instOmega) > Math.abs(p.dragOmega) ? instOmega : p.dragOmega)
          : (p.dragOmega * 0.45 + instOmega * 0.55);

        p.lastTheta = theta;
        p.lastTs = now;
        drawWheel(state.currentAngle);
        if (typeof broadcastTvDragThrottled === 'function') broadcastTvDragThrottled(state.currentAngle);

        const arc = (2 * Math.PI) / getSlices().length;
        if (Math.abs(state.currentAngle - wheelPhysics.lastTickAngle) >= arc) {
          sound.playTick();
          sound.vibrate(10);
          wheelPhysics.lastTickAngle = state.currentAngle;
        }
      });

      const finishPointer = (e) => {
        const p = wheelPhysics.pointer;
        if (!p.active || e.pointerId !== p.id) return;
        p.active = false;
        const wasDragging = p.dragging;
        p.dragging = false;

        if (wheelPhysics.phase === 'braked' || wheelPhysics.phase === 'revealing') return;

        if (!wasDragging) {
          // Toque rápido en la ruleta = arranca o suma impulso (+Fuerza)
          spinWheel();
          return;
        }

        // Si soltó después de arrastrar
        const idleSinceMove = performance.now() - p.lastTs;
        const rawDragOmega = idleSinceMove > 90 ? 0 : p.dragOmega;
        const releaseOmega = Math.max(-PHYS_MAX_OMEGA, Math.min(PHYS_MAX_OMEGA, rawDragOmega));
        if (wheelPhysics.hasArmedSpin) {
          if (Math.abs(releaseOmega) > Math.abs(wheelPhysics.omega)) {
            wheelPhysics.omega = releaseOmega;
          }
          wheelPhysics.phase = 'spinning';
          updateWheelSpinControls();
          ensurePhysicsLoop();
        } else if (Math.abs(releaseOmega) >= PHYS_MIN_ARM_OMEGA) {
          wheelPhysics.omega = releaseOmega;
          wheelPhysics.hasArmedSpin = true;
          wheelPhysics.brakeUsed = false;
          wheelPhysics.phase = 'spinning';
          state.isSpinning = true;
          sound.playTick();
          sound.vibrate(16);
          updateWheelSpinControls();
          ensurePhysicsLoop();
          if (mp && mp.active) {
            sendMultiplayerMessage({
              type: 'SPIN_PHYSICS',
              action: 'impulse',
              angle: state.currentAngle,
              omega: wheelPhysics.omega,
              spinner: state.currentSpinner
            });
          }
          if (typeof broadcastTvPhysics === 'function') {
            broadcastTvPhysics('impulse', { angle: state.currentAngle, omega: wheelPhysics.omega });
          }
        } else {
          // Empuje demasiado suave (< mínimo): desliza suave y no arma reto para evitar trampas
          wheelPhysics.omega = releaseOmega;
          wheelPhysics.hasArmedSpin = false;
          wheelPhysics.phase = 'coast_abort';
          state.isSpinning = false;
          updateWheelSpinControls('⚡ Arrastra o toca más rápido para lanzar');
          if (Math.abs(wheelPhysics.omega) > PHYS_STOP_OMEGA) {
            ensurePhysicsLoop();
          }
        }
      };

      wheelEl.addEventListener('pointerup', finishPointer);
      wheelEl.addEventListener('pointercancel', finishPointer);
    })();

    // Timer screen buttons
    document.getElementById('btn-timer-skip').addEventListener('click', () => {
      if (state.lastSpinSlice && state.lastSpinSlice.type === 'awkward') {
        if (state.activeTimer) clearInterval(state.activeTimer);
        state.flagExtraReason = '👀 Evadió Pregunta Incómoda ➔ Penitencia';
        setupDareScreen();
        return;
      }
      if (state.lastSpinSlice && state.lastSpinSlice.type === 'flag' && (state.flagHitsCount || 0) >= 2) {
        if (state.activeTimer) clearInterval(state.activeTimer);
        state.flagExtraReason = '🔥 Defecto ×' + state.flagHitsCount + ' · Penitencia';
        setupDareScreen();
        return;
      }
      passTurnWithDrink();
    });
    document.getElementById('btn-dare-skip').addEventListener('click', passTurnWithDrink);
    document.getElementById('btn-timer-pass').addEventListener('click', () => {
      if (state.activeTimer) clearInterval(state.activeTimer);
      if (state.lastSpinSlice && state.lastSpinSlice.type === 'drink') {
        completeDare();
        return;
      }
      showJudgePanel();
    });

    document.getElementById('btn-judge-yes').addEventListener('click', () => {
      registerRoundProgress();
    });
    document.getElementById('btn-judge-no').addEventListener('click', () => {
      sound.vibrate(50);
      if (state.lastSpinSlice && state.lastSpinSlice.type === 'awkward') {
        state.flagExtraReason = '👀 No convenció en Pregunta Incómoda ➔ Penitencia';
        setupDareScreen();
        return;
      }
      setupDefenseScreen();
    });
    document.getElementById('btn-timeup-said').addEventListener('click', () => showJudgePanel());
    document.getElementById('btn-timeup-drink').addEventListener('click', () => passTurnWithDrink());
    document.getElementById('btn-timeup-dare').addEventListener('click', () => setupDareScreen());

    document.getElementById('btn-timer-fail').addEventListener('click', () => {
      if (state.activeTimer) clearInterval(state.activeTimer);
      sound.vibrate(50);
      if (state.lastSpinSlice && state.lastSpinSlice.type === 'drink') {
        setupDareScreen();
        return;
      }
      setupDefenseScreen();
    });

    // Defense screen buttons
    document.getElementById('btn-defense-pass').addEventListener('click', () => {
      if (state.activeTimer) clearInterval(state.activeTimer);
      registerRoundProgress();
    });

    const btnDefenseSkip = document.getElementById('btn-defense-skip');
    if (btnDefenseSkip) {
      btnDefenseSkip.addEventListener('click', () => {
        if (state.activeTimer) clearInterval(state.activeTimer);
        passTurnWithDrink();
      });
    }

    document.getElementById('btn-defense-fail').addEventListener('click', () => {
      if (state.activeTimer) clearInterval(state.activeTimer);
      setupDareScreen();
    });

    // Dare screen buttons
    document.getElementById('btn-swap-dare').addEventListener('click', () => {
      setupDareScreen();
      sound.playTick();
    });

    document.getElementById('btn-dare-done').addEventListener('click', () => {
      completeDare();
    });

    function registerRoundProgress() {
      completeDare();
    }
    function completeDare() {
      state.daresCompleted++;
      state.phaseDaresCount[state.currentPhase] = (state.phaseDaresCount[state.currentPhase] || 0) + 1;

      const targetInPhase = state.daresPerPhase[state.currentPhase] || 2;

      // Si está en modo Auto (🔓), avanza de nivel automáticamente tras cumplir la cuota
      if (!state.isLevelLocked) {
        if (state.phaseDaresCount[state.currentPhase] >= targetInPhase) {
          const maxPhaseForMode = 4;
          if (state.currentPhase < maxPhaseForMode) {
            const nextPhase = state.currentPhase + 1;
            if (nextPhase >= 3 && !(mp && mp.active)) {
              state.lastCheckinSpin = state.spinsCount || 0;
              showLevelConsentGate(nextPhase, (agreed) => {
                if (agreed) {
                  state.currentPhase = nextPhase;
                  sound.playGong();
                  sound.vibrate([100, 50, 100]);
                } else {
                  state.isLevelLocked = true;
                }
                updateTrackerUI();
                saveSession();
                advanceTurnAndShowWheel();
              });
              return;
            }
            state.currentPhase++;
            sound.playGong();
            sound.vibrate([100, 50, 100]);
          }
        }
      }

      updateTrackerUI();
      sound.playSuccess();
      advanceTurnAndShowWheel();
    }

    // Discreet Level & Hold Control (Stealth Control)
    const btnToggleHold = document.getElementById('btn-toggle-hold');
    const selectLevelQuick = document.getElementById('select-level-quick');
    const modalLevelControl = document.getElementById('modal-level-control');
    const btnCloseLevelControl = document.getElementById('btn-close-level-control');
    const btnToggleAutoHold = document.getElementById('btn-toggle-auto-hold');

    if (selectLevelQuick) {
      selectLevelQuick.addEventListener('change', (e) => {
        const chosen = parseInt(e.target.value, 10);
        if (chosen === state.currentPhase) return;
        selectLevelQuick.value = state.currentPhase;
        const applyLevel = () => {
          state.currentPhase = chosen;
          sound.playSuccess();
          sound.vibrate([40, 20, 40]);
          updateTrackerUI();
          drawWheel(state.currentAngle || 0);
          const dareScreen = document.getElementById('screen-dare');
          if (dareScreen && dareScreen.classList.contains('active')) setupDareScreen();
          const timerScreen = document.getElementById('screen-timer');
          if (timerScreen && timerScreen.classList.contains('active') && state.lastSpinSlice && state.lastSpinSlice.type === 'drink') setupTimerScreen(state.lastSpinSlice);
        };
        if (chosen > state.currentPhase && !state.demoMode && typeof showLevelConsentGate === 'function') {
          showLevelConsentGate(chosen, (agreed) => { if (agreed) applyLevel(); });
        } else {
          applyLevel();
        }
      });
    }

    if (btnToggleHold) {
      btnToggleHold.addEventListener('click', (e) => {
        e.stopPropagation();
        state.isLevelLocked = !state.isLevelLocked;
        sound.playTick();
        sound.vibrate(30);
        updateTrackerUI();
      });
    }

    if (btnCloseLevelControl) {
      btnCloseLevelControl.addEventListener('click', () => {
        modalLevelControl.classList.remove('open');
      });
    }

    if (btnToggleAutoHold) {
      btnToggleAutoHold.addEventListener('click', () => {
        state.isLevelLocked = !state.isLevelLocked;
        sound.playTick();
        sound.vibrate(30);
        updateTrackerUI();
      });
    }

    document.querySelectorAll('.level-select-option').forEach(btn => {
      btn.addEventListener('click', () => {
        const selectedLevel = parseInt(btn.dataset.level, 10);
        state.currentPhase = selectedLevel;
        state.isLevelLocked = true;
        sound.playSuccess();
        sound.vibrate([50, 30, 50]);
        updateTrackerUI();
        modalLevelControl.classList.remove('open');
      });
    });

    // Secret Blind Match Listeners
    document.getElementById('btn-start-vote').addEventListener('click', () => {
      sound.playTick();
      document.getElementById('vote-step-1').style.display = 'none';
      document.getElementById('vote-step-2').style.display = 'block';
      document.getElementById('vote-title-p2').innerText = `Vota ${state.p2}`;
      document.getElementById('vote-desc-p2').innerHTML = `Pásale el celular a <b>${escapeHtml(state.p2)}</b> para que vote a ciegas:<br><br>¿Te gustaría continuar la noche y los retos en un lugar más cómodo y privado?`;
    });

    function registerVoteP2(vote) {
      state.voteP2 = vote;
      sound.playTick();
      sound.vibrate(30);
      document.getElementById('vote-step-2').style.display = 'none';
      document.getElementById('vote-step-3').style.display = 'block';
      document.getElementById('vote-title-p1').innerText = `Vota ${state.p1}`;
      document.getElementById('vote-desc-p1').innerHTML = `¡Voto registrado en secreto! 🤫<br>Devuélvele el celular a <b>${escapeHtml(state.p1)}</b>.<br><br>¿Tú también quieres continuar en un lugar más cómodo y privado?`;
    }

    document.getElementById('btn-vote-p2-yes').addEventListener('click', () => registerVoteP2(true));
    document.getElementById('btn-vote-p2-no').addEventListener('click', () => registerVoteP2(false));

    function registerVoteP1(vote) {
      state.voteP1 = vote;
      document.getElementById('vote-step-3').style.display = 'none';

      // Chequeo de coincidencia estilo Tinder:
      // Solo si AMBOS dijeron que sí, es Match!
      if (state.voteP1 === true && state.voteP2 === true) {
        sound.playSuccess();
        sound.vibrate([100, 50, 100, 50, 200]);
        document.getElementById('vote-match-success').style.display = 'block';
        setTimeout(() => { if (typeof broadcastTvSnapshot === 'function') broadcastTvSnapshot(); }, 20);
        document.getElementById('vote-match-fail').style.display = 'none';
      } else {
        // Si uno o ambos dijeron que no, no hay rechazo visible ni culpas
        sound.playTick();
        sound.vibrate(40);
        document.getElementById('vote-match-success').style.display = 'none';
        document.getElementById('vote-match-fail').style.display = 'block';
      }
    }

    document.getElementById('btn-vote-p1-yes').addEventListener('click', () => registerVoteP1(true));
    document.getElementById('btn-vote-p1-no').addEventListener('click', () => registerVoteP1(false));

    document.getElementById('btn-match-bill').addEventListener('click', () => {
      sound.playSuccess();
      showScreen('screen-wheel');
    });

    document.getElementById('btn-match-continue-bar').addEventListener('click', () => {
      sound.playSuccess();
      state.isLevelLocked = true;
      updateTrackerUI();
      showScreen('screen-wheel');
    });

    // =========================================================
    // STAGE 6: ESCÁNER CRONOLÓGICO DE DESEOS (PRESENCIAL + ASÍNCRONO POR WHATSAPP)
    // =========================================================
    state.bedStageMode = 'select_p2';
    state.bedCatIdx = 0;
    state.bedSelectedIds = { 1: new Set(), 2: new Set() };
    state.bedLimitIds = { 1: new Set(), 2: new Set() };
    state.bedCustomDislike = { 1: '', 2: '' };
    state.bedAllPoolForRandom = [];
    state.generatedInviteUrl = '';

    function encodeUrlPayload(obj) {
      const json = JSON.stringify(obj);
      const b64 = btoa(unescape(encodeURIComponent(json)));
      return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    function decodeUrlPayload(token) {
      try {
        let b64 = token.replace(/-/g, '+').replace(/_/g, '/');
        while (b64.length % 4) b64 += '=';
        if (token.length > 6000) return null;
        const json = decodeURIComponent(escape(atob(b64)));
        const obj = JSON.parse(json);
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
        for (const k of Object.keys(obj)) {
          const v = obj[k];
          if (typeof v === 'string') obj[k] = v.slice(0, 400);
          else if (Array.isArray(v)) obj[k] = v.filter(x => typeof x === 'string' || typeof x === 'number').slice(0, 200);
          else if (v !== null && typeof v !== 'number' && typeof v !== 'boolean') delete obj[k];
        }
        return obj;
      } catch (e) {
        return null;
      }
    }

    function getCleanBaseUrl() {
      return window.location.origin + window.location.pathname;
    }

    const btnGoBedSwipes = document.getElementById('btn-go-bed-swipes');
    if (btnGoBedSwipes) {
      btnGoBedSwipes.addEventListener('click', () => {
        sound.playSuccess();
        showBedSwipesScreen();
      });
    }

    function hideAllBedSteps() {
      ['bed-step-intro', 'bed-step-tinder-swipe', 'bed-step-pose-pick', 'bed-step-pose-result', 'bed-step-write', 'bed-step-handoff', 'bed-step-async-share', 'bed-step-results'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
      });
    }

    function getUnaskedSwipeableItems() {
      const asked = state.bedAskedIds || new Set();
      return getAllSwipeableItems().filter(it => !asked.has(it.id));
    }

    const ANIMATED_POSES = [
      { id: 's69', name: 'El 69' },
      { id: 'misionero', name: 'Misionero' },
      { id: 'vaquera', name: 'Vaquera' },
      { id: 'en4', name: 'En 4' },
      { id: 'pollo', name: 'Cruce Íntimo' },
      { id: 'loto', name: 'El Loto' },
      { id: 'cuchara', name: 'La Cuchara' },
      { id: 'pared', name: 'De Pie' },
      { id: 'vaquera_inv', name: 'Vaquera Invertida' },
      { id: 'borde', name: 'El Borde' },
      { id: 'alineacion', name: 'La Alineación (CAT)' },
      { id: 'abrazocruzado', name: 'El Abrazo Cruzado' },
      { id: 'mariposa', name: 'La Mariposa' },
      { id: 'tijera', name: 'La Tijera' },
      { id: 'esfinge', name: 'La Esfinge' },
      { id: 'puente', name: 'El Puente (Arco)' },
      { id: 'trono', name: 'El Trono (En Silla)' },
      { id: 'cascada', name: 'La Cascada' },
      { id: 'balanza', name: 'La Balanza (De Pie)' },
      { id: 'carretilla', name: 'La Carretilla' }
    ];

    function getPoseSvgMarkup(poseId, uidSuffix = '') {
      const fId = 'glowCoral_' + poseId + '_' + uidSuffix;
      const defs = `<defs><filter id="${fId}" x="-25%" y="-25%" width="150%" height="150%"><feDropShadow dx="0" dy="0" stdDeviation="3.5" flood-color="#FB3B5E" flood-opacity="0.45"/></filter></defs>`;
      const floor = `<ellipse cx="120" cy="136" rx="84" ry="5.5" fill="rgba(255,255,255,0.06)"/>`;

      if (poseId === 'loto') {
        return `<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg">${defs}${floor}
          <g class="pose-anim-loto-a">
            <circle cx="84" cy="39" r="11" fill="#EAEBF2"/>
            <path d="M77 54 C69 75, 67 104, 70 124 C72 134, 86 137, 120 135 C139 134, 148 128, 144 121 C140 116, 124 117, 105 117 C100 96, 98 73, 93 56 C90 51, 80 51, 77 54 Z" fill="#EAEBF2" opacity="0.92"/>
            <path d="M87 68 C103 74, 120 79, 134 86 C139 89, 136 96, 130 94 C114 90, 99 84, 83 78 Z" fill="#EAEBF2" opacity="0.88"/>
          </g>
          <g class="pose-anim-loto-b" filter="url(#${fId})">
            <circle cx="132" cy="43" r="10.5" fill="#FB3B5E"/>
            <path d="M126 57 C139 67, 149 84, 144 103 C140 117, 124 124, 103 122 C91 121, 75 129, 66 126 C60 124, 62 117, 71 114 C86 109, 102 106, 114 102 C122 92, 120 74, 117 60 C116 55, 122 54, 126 57 Z" fill="#FB3B5E" opacity="0.95"/>
            <path d="M124 64 C112 58, 99 54, 88 53 C83 53, 83 60, 88 62 C100 64, 111 69, 120 74 Z" fill="#FB3B5E"/>
          </g>
        </svg>`;
      }
      if (poseId === 'vaquera') {
        return `<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg">${defs}${floor}
          <g class="pose-anim-amazona-a">
            <circle cx="48" cy="112" r="10.5" fill="#EAEBF2"/>
            <path d="M60 114 C78 113, 104 116, 128 117 C157 118, 184 119, 200 122 C205 123, 205 132, 198 132 C166 132, 128 133, 90 132 C72 132, 58 128, 56 121 C55 117, 57 114, 60 114 Z" fill="#EAEBF2" opacity="0.92"/>
            <path d="M79 117 C92 106, 106 100, 118 98 C123 98, 124 105, 118 107 C106 110, 94 116, 85 123 Z" fill="#EAEBF2" opacity="0.88"/>
          </g>
          <g class="pose-anim-amazona-b" filter="url(#${fId})">
            <circle cx="116" cy="34" r="10.5" fill="#FB3B5E"/>
            <path d="M113 48 C127 56, 136 72, 131 92 C143 99, 154 109, 149 123 C146 131, 134 133, 118 131 C112 130, 112 122, 120 122 C131 121, 136 117, 133 111 C128 104, 115 102, 110 92 C107 78, 105 60, 105 50 C106 46, 110 46, 113 48 Z" fill="#FB3B5E" opacity="0.95"/>
            <path d="M110 56 C98 74, 86 95, 76 112 C73 117, 79 121, 84 115 C95 98, 105 79, 116 63 Z" fill="#FB3B5E"/>
          </g>
        </svg>`;
      }
      if (poseId === 'vaquera_inv') {
        return `<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg">${defs}${floor}
          <g class="pose-anim-amazona-a">
            <circle cx="48" cy="112" r="10.5" fill="#EAEBF2"/>
            <path d="M60 114 C78 113, 104 116, 128 117 C157 118, 184 119, 200 122 C205 123, 205 132, 198 132 C166 132, 128 133, 90 132 C72 132, 58 128, 56 121 Z" fill="#EAEBF2" opacity="0.92"/>
          </g>
          <g class="pose-anim-vaqinv-b" filter="url(#${fId})">
            <circle cx="132" cy="36" r="10.5" fill="#FB3B5E"/>
            <path d="M126 50 C114 58, 108 75, 114 94 C104 102, 98 112, 103 124 C106 131, 118 132, 134 130 C139 129, 139 122, 131 121 C121 121, 117 117, 120 111 C124 104, 135 101, 138 91 C140 77, 140 61, 136 52 C134 48, 129 48, 126 50 Z" fill="#FB3B5E" opacity="0.95"/>
            <path d="M135 58 C148 76, 160 94, 170 112 C173 117, 167 121, 162 115 C151 98, 140 80, 129 64 Z" fill="#FB3B5E"/>
          </g>
        </svg>`;
      }
      if (poseId === 'misionero') {
        return `<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg">${defs}${floor}
          <g>
            <circle cx="48" cy="116" r="10" fill="#EAEBF2"/>
            <path d="M58 118 C80 120, 114 121, 144 121 L200 123 C205 124, 205 132, 198 132 L88 132 C68 132, 56 128, 56 122 Z" fill="#EAEBF2" opacity="0.92"/>
            <path d="M84 120 Q114 104, 134 94 C138 92, 141 98, 136 102 C118 113, 98 122, 86 124 Z" fill="#EAEBF2" opacity="0.86"/>
          </g>
          <g class="pose-anim-misionero-b" filter="url(#${fId})">
            <circle cx="72" cy="76" r="10" fill="#FB3B5E"/>
            <path d="M82 82 C104 82, 134 94, 162 108 C178 116, 194 120, 202 122 C206 123, 205 130, 196 129 C174 127, 150 118, 126 108 C108 100, 92 98, 79 92 C75 90, 77 82, 82 82 Z" fill="#FB3B5E" opacity="0.95"/>
            <path d="M77 88 C68 98, 64 112, 63 122 C63 127, 70 128, 72 122 C74 112, 78 101, 85 93 Z" fill="#FB3B5E"/>
          </g>
        </svg>`;
      }
      if (poseId === 'en4') {
        return `<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg">${defs}${floor}
          <g>
            <circle cx="66" cy="70" r="10" fill="#EAEBF2"/>
            <path d="M76 77 C96 76, 118 78, 132 84 C140 88, 142 100, 136 116 C133 125, 124 131, 108 130 C102 130, 102 122, 110 121 C120 121, 124 116, 124 106 C124 98, 112 94, 84 92 C76 91, 71 84, 76 77 Z" fill="#EAEBF2" opacity="0.92"/>
            <path d="M78 86 C72 100, 68 114, 67 126 C67 131, 74 132, 76 126 C78 114, 82 102, 87 90 Z" fill="#EAEBF2" opacity="0.9"/>
          </g>
          <g class="pose-anim-en4-b" filter="url(#${fId})">
            <circle cx="156" cy="48" r="10" fill="#FB3B5E"/>
            <path d="M150 61 C146 76, 140 90, 138 104 C146 112, 158 118, 174 123 C180 125, 178 132, 170 131 C150 129, 132 122, 128 108 C126 94, 134 74, 142 60 C145 56, 151 57, 150 61 Z" fill="#FB3B5E" opacity="0.95"/>
            <path d="M142 68 C130 74, 120 80, 114 86 C110 90, 115 95, 121 91 C128 86, 136 80, 145 75 Z" fill="#FB3B5E"/>
          </g>
        </svg>`;
      }
      if (poseId === 's69') {
        return `<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg">${defs}${floor}
          <g>
            <circle cx="52" cy="115" r="10" fill="#EAEBF2"/>
            <path d="M64 117 C92 117, 132 119, 168 119 C184 119, 194 117, 198 122 C201 127, 194 131, 180 131 L82 131 C66 131, 58 127, 58 121 Z" fill="#EAEBF2" opacity="0.92"/>
            <path d="M98 118 Q112 104, 130 100 C134 99, 136 105, 130 108 C116 112, 108 118, 100 122 Z" fill="#EAEBF2" opacity="0.86"/>
          </g>
          <g class="pose-anim-s69-b" filter="url(#${fId})">
            <circle cx="186" cy="94" r="10" fill="#FB3B5E"/>
            <path d="M174 88 C152 80, 122 76, 94 78 C74 80, 56 88, 44 92 C39 94, 41 102, 48 100 C66 96, 86 92, 112 92 C136 92, 158 96, 172 98 C178 99, 180 90, 174 88 Z" fill="#FB3B5E" opacity="0.95"/>
            <path d="M148 86 Q132 98, 116 106 C112 108, 115 114, 121 111 C136 104, 148 96, 154 90 Z" fill="#FB3B5E"/>
          </g>
        </svg>`;
      }
      if (poseId === 'pollo') {
        return `<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg">${defs}${floor}
          <g>
            <circle cx="48" cy="116" r="10" fill="#EAEBF2"/>
            <path d="M60 119 C80 122, 104 123, 124 120 C132 118, 136 108, 126 96 C116 84, 100 72, 92 66 C87 62, 81 68, 86 73 C95 82, 108 94, 114 104 C98 110, 76 110, 62 114 C56 115, 56 119, 60 119 Z" fill="#EAEBF2" opacity="0.92"/>
            <path d="M58 124 L132 132 C137 132, 138 125, 131 124 L62 119 Z" fill="#EAEBF2" opacity="0.88"/>
          </g>
          <g class="pose-anim-pollo-b" filter="url(#${fId})">
            <circle cx="146" cy="48" r="10" fill="#FB3B5E"/>
            <path d="M140 60 C130 74, 124 90, 128 106 C132 118, 148 126, 172 128 C179 129, 180 121, 172 120 C156 118, 146 112, 144 100 C143 88, 147 72, 150 62 C151 57, 143 56, 140 60 Z" fill="#FB3B5E" opacity="0.95"/>
            <path d="M136 68 C122 72, 108 78, 98 84 C93 87, 97 93, 103 90 C114 84, 126 78, 139 75 Z" fill="#FB3B5E"/>
          </g>
        </svg>`;
      }
      if (poseId === 'cuchara') {
        return `<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg">${defs}${floor}
          <g>
            <circle cx="152" cy="88" r="10" fill="#EAEBF2"/>
            <path d="M140 94 C120 96, 98 102, 92 112 C88 119, 98 126, 126 128 C150 129, 174 128, 192 129 C198 129, 198 121, 191 120 C168 118, 140 118, 114 114 C122 108, 134 104, 144 102 C148 101, 146 93, 140 94 Z" fill="#EAEBF2" opacity="0.92"/>
          </g>
          <g class="pose-anim-cuchara-b" filter="url(#${fId})">
            <circle cx="122" cy="76" r="10" fill="#FB3B5E"/>
            <path d="M110 82 C88 86, 68 96, 66 110 C64 122, 82 130, 116 131 C140 132, 162 131, 178 131 C184 131, 184 123, 177 122 C150 121, 116 121, 90 116 C86 106, 98 96, 115 91 C120 89, 116 81, 110 82 Z" fill="#FB3B5E" opacity="0.94"/>
            <path d="M104 90 C116 96, 128 102, 138 106 C142 108, 140 114, 134 112 C122 108, 110 102, 99 96 Z" fill="#FB3B5E"/>
          </g>
        </svg>`;
      }
      if (poseId === 'pared') {
        return `<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg">${defs}${floor}
          <line x1="76" y1="22" x2="76" y2="136" stroke="rgba(255,255,255,0.14)" stroke-width="2.5" stroke-linecap="round"/>
          <g>
            <circle cx="96" cy="34" r="9.5" fill="#EAEBF2"/>
            <path d="M90 46 C86 64, 86 84, 90 102 L86 132 C85 136, 92 137, 94 132 L100 102 C104 84, 104 64, 102 48 C100 44, 92 44, 90 46 Z" fill="#EAEBF2" opacity="0.92"/>
            <path d="M98 58 Q114 70, 126 80 C130 83, 127 89, 121 86 C110 80, 100 72, 95 66 Z" fill="#EAEBF2" opacity="0.88"/>
          </g>
          <g class="pose-anim-pared-b" filter="url(#${fId})">
            <circle cx="134" cy="40" r="9.5" fill="#FB3B5E"/>
            <path d="M138 52 C144 68, 142 86, 134 98 L138 132 C139 136, 131 137, 130 132 L126 102 C112 96, 100 88, 92 84 C88 82, 90 75, 96 77 C108 82, 120 88, 128 90 C132 76, 130 62, 128 53 C129 49, 136 48, 138 52 Z" fill="#FB3B5E" opacity="0.95"/>
            <path d="M132 58 Q116 52, 103 48 C99 47, 99 53, 104 55 C115 59, 124 63, 130 66 Z" fill="#FB3B5E"/>
          </g>
        </svg>`;
      }
      if (poseId === 'borde') {
        return `<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg">${defs}${floor}
          <path d="M30 104 L132 104 L132 135" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
          <g>
            <circle cx="52" cy="84" r="9.5" fill="#EAEBF2"/>
            <path d="M62 88 C82 90, 104 92, 126 92 C134 92, 138 96, 136 102 C132 104, 100 103, 62 100 C56 99, 57 88, 62 88 Z" fill="#EAEBF2" opacity="0.92"/>
            <path d="M126 94 Q142 82, 152 72 C156 68, 161 73, 157 78 C147 89, 136 98, 128 100 Z" fill="#EAEBF2" opacity="0.86"/>
          </g>
          <g class="pose-anim-borde-b" filter="url(#${fId})">
            <circle cx="164" cy="38" r="9.5" fill="#FB3B5E"/>
            <path d="M160 50 C156 68, 154 84, 158 102 L156 132 C155 136, 163 137, 164 132 L168 102 C170 84, 170 68, 168 52 C166 47, 161 47, 160 50 Z" fill="#FB3B5E" opacity="0.95"/>
            <path d="M160 60 C148 68, 138 78, 130 86 C126 90, 131 95, 136 91 C145 83, 153 75, 161 68 Z" fill="#FB3B5E"/>
          </g>
        </svg>`;
      }
      if (poseId === 'alineacion') {
        return `<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg">${defs}${floor}
          <g>
            <circle cx="44" cy="116" r="10" fill="#EAEBF2"/>
            <path d="M55 119 C80 120, 120 121, 166 122 L202 124 C207 125, 206 132, 198 132 L78 132 C62 132, 52 128, 52 122 Z" fill="#EAEBF2" opacity="0.92"/>
            <path d="M108 121 Q132 108, 152 103 C157 102, 160 108, 154 111 C136 117, 118 123, 108 125 Z" fill="#EAEBF2" opacity="0.86"/>
          </g>
          <g class="pose-anim-misionero-b" filter="url(#${fId})">
            <circle cx="62" cy="88" r="10" fill="#FB3B5E"/>
            <path d="M72 93 C98 94, 130 102, 164 112 C180 116, 194 119, 202 120 C206 121, 205 128, 196 128 C170 126, 140 118, 114 112 C94 108, 79 106, 68 101 C64 98, 66 92, 72 93 Z" fill="#FB3B5E" opacity="0.95"/>
            <path d="M70 96 C60 102, 52 110, 48 116 C46 120, 52 123, 56 118 C61 112, 68 106, 75 101 Z" fill="#FB3B5E"/>
          </g>
        </svg>`;
      }
      if (poseId === 'abrazocruzado') {
        return `<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg">${defs}${floor}
          <g class="pose-anim-loto-a">
            <circle cx="88" cy="42" r="10" fill="#EAEBF2"/>
            <path d="M82 55 C76 74, 76 96, 80 116 C82 126, 98 131, 132 128 C144 127, 148 121, 140 117 C124 114, 108 113, 100 110 C98 92, 98 72, 94 56 C92 52, 84 52, 82 55 Z" fill="#EAEBF2" opacity="0.92"/>
            <path d="M90 66 Q110 72, 128 74 C133 74, 134 81, 127 81 C112 80, 98 76, 88 73 Z" fill="#EAEBF2" opacity="0.88"/>
          </g>
          <g class="pose-anim-loto-b" filter="url(#${fId})">
            <circle cx="142" cy="44" r="10" fill="#FB3B5E"/>
            <path d="M136 56 C146 72, 148 94, 138 112 C130 120, 108 126, 74 124 C66 123, 66 116, 74 115 C94 113, 110 109, 120 105 C126 92, 126 74, 126 58 C126 53, 133 52, 136 56 Z" fill="#FB3B5E" opacity="0.95"/>
            <path d="M132 62 Q114 54, 98 50 C93 49, 92 56, 98 58 C111 61, 122 66, 129 70 Z" fill="#FB3B5E"/>
          </g>
        </svg>`;
      }
      if (poseId === 'mariposa') {
        return `<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg">${defs}${floor}
          <path d="M26 102 L126 102 L126 135" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
          <g>
            <circle cx="48" cy="86" r="9.5" fill="#EAEBF2"/>
            <path d="M58 89 C78 91, 102 93, 122 93 C128 93, 132 97, 130 102 C122 103, 94 102, 58 100 C53 99, 54 89, 58 89 Z" fill="#EAEBF2" opacity="0.92"/>
            <path d="M120 92 Q138 72, 152 54 C156 50, 162 55, 157 60 C144 77, 132 92, 124 98 Z" fill="#EAEBF2" opacity="0.88"/>
            <path d="M122 95 Q140 82, 154 70 C158 67, 162 72, 157 76 C144 87, 132 96, 125 99 Z" fill="#EAEBF2" opacity="0.72"/>
          </g>
          <g class="pose-anim-borde-b" filter="url(#${fId})">
            <circle cx="164" cy="36" r="9.5" fill="#FB3B5E"/>
            <path d="M160 48 C154 66, 154 84, 158 102 L156 132 C155 136, 163 137, 164 132 L168 102 C170 84, 170 66, 168 50 C166 45, 161 45, 160 48 Z" fill="#FB3B5E" opacity="0.95"/>
            <path d="M158 58 C146 68, 136 78, 128 86 C124 90, 129 95, 134 91 C143 83, 152 74, 160 66 Z" fill="#FB3B5E"/>
          </g>
        </svg>`;
      }
      if (poseId === 'tijera') {
        return `<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg">${defs}${floor}
          <g>
            <circle cx="52" cy="96" r="9.5" fill="#EAEBF2"/>
            <path d="M62 100 C84 106, 108 114, 130 118 L188 124 C194 125, 193 132, 185 132 L120 128 C96 125, 72 117, 58 108 C55 105, 57 99, 62 100 Z" fill="#EAEBF2" opacity="0.92"/>
            <path d="M116 114 Q146 104, 174 98 C179 97, 181 103, 175 105 C148 112, 126 118, 114 120 Z" fill="#EAEBF2" opacity="0.86"/>
          </g>
          <g class="pose-anim-cuchara-b" filter="url(#${fId})">
            <circle cx="182" cy="84" r="9.5" fill="#FB3B5E"/>
            <path d="M172 90 C150 98, 126 108, 104 114 L54 124 C48 125, 49 132, 57 132 L114 124 C140 119, 164 108, 176 98 C179 95, 177 89, 172 90 Z" fill="#FB3B5E" opacity="0.94"/>
            <path d="M122 108 Q94 98, 72 92 C67 91, 65 97, 71 99 C92 106, 112 112, 122 114 Z" fill="#FB3B5E"/>
          </g>
        </svg>`;
      }
      if (poseId === 'esfinge') {
        return `<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg">${defs}${floor}
          <g>
            <circle cx="62" cy="70" r="9.5" fill="#EAEBF2"/>
            <path d="M68 82 C82 94, 102 108, 126 114 L182 124 C188 125, 187 132, 179 132 L120 128 C96 125, 76 110, 62 92 C58 87, 63 80, 68 82 Z" fill="#EAEBF2" opacity="0.92"/>
            <path d="M64 88 C58 100, 56 114, 52 126 C51 130, 58 132, 62 128 L72 126 C77 126, 77 120, 71 120 L63 120 L70 94 Z" fill="#EAEBF2" opacity="0.88"/>
          </g>
          <g class="pose-anim-en4-b" filter="url(#${fId})">
            <circle cx="152" cy="52" r="9.5" fill="#FB3B5E"/>
            <path d="M146 64 C138 78, 132 94, 130 108 C138 118, 156 124, 178 126 C184 127, 184 120, 176 118 C158 115, 146 110, 144 100 C145 86, 150 74, 154 65 C155 61, 148 60, 146 64 Z" fill="#FB3B5E" opacity="0.95"/>
            <path d="M142 70 C126 78, 110 86, 98 94 C93 97, 97 103, 103 99 C116 92, 130 84, 144 78 Z" fill="#FB3B5E"/>
          </g>
        </svg>`;
      }
      if (poseId === 'puente') {
        return `<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg">${defs}${floor}
          <g>
            <circle cx="48" cy="119" r="9.5" fill="#EAEBF2"/>
            <path d="M58 122 C74 104, 94 84, 118 84 C132 84, 140 94, 144 108 L150 130 C151 134, 144 135, 142 130 L134 108 C128 96, 118 96, 106 100 C92 106, 78 118, 66 128 C61 132, 54 127, 58 122 Z" fill="#EAEBF2" opacity="0.92"/>
          </g>
          <g class="pose-anim-pollo-b" filter="url(#${fId})">
            <circle cx="158" cy="46" r="9.5" fill="#FB3B5E"/>
            <path d="M152 58 C144 74, 138 90, 140 106 C146 118, 162 126, 182 128 C188 129, 188 121, 181 120 C166 118, 156 112, 154 100 C154 88, 158 72, 160 61 C161 56, 155 55, 152 58 Z" fill="#FB3B5E" opacity="0.95"/>
            <path d="M148 66 C136 74, 126 82, 118 88 C114 91, 118 96, 124 92 C132 86, 141 79, 151 73 Z" fill="#FB3B5E"/>
          </g>
        </svg>`;
      }
      if (poseId === 'trono') {
        return `<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg">${defs}${floor}
          <path d="M74 52 L78 106 L128 106 L128 135 M78 106 L78 135" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
          <g>
            <circle cx="96" cy="42" r="9.5" fill="#EAEBF2"/>
            <path d="M90 54 C86 72, 86 90, 90 102 L126 104 L128 132 C128 136, 136 136, 136 131 L134 100 C134 94, 128 92, 118 92 L104 92 C102 76, 102 64, 100 54 C99 50, 91 50, 90 54 Z" fill="#EAEBF2" opacity="0.92"/>
            <path d="M96 66 Q112 72, 124 76 C128 77, 128 83, 122 82 C110 79, 100 75, 94 72 Z" fill="#EAEBF2" opacity="0.88"/>
          </g>
          <g class="pose-anim-amazona-b" filter="url(#${fId})">
            <circle cx="134" cy="36" r="9.5" fill="#FB3B5E"/>
            <path d="M132 48 C138 64, 136 82, 126 94 C118 102, 100 106, 86 106 C80 106, 80 113, 88 113 C108 113, 124 108, 134 96 C144 84, 146 64, 140 49 C139 45, 133 45, 132 48 Z" fill="#FB3B5E" opacity="0.95"/>
            <path d="M130 56 Q114 48, 102 44 C98 43, 97 49, 102 51 C113 55, 122 59, 128 63 Z" fill="#FB3B5E"/>
          </g>
        </svg>`;
      }
      if (poseId === 'cascada') {
        return `<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg">${defs}${floor}
          <g>
            <circle cx="88" cy="52" r="9.5" fill="#EAEBF2"/>
            <path d="M92 64 C100 80, 106 98, 106 114 L58 124 C52 125, 53 132, 61 132 L114 125 C120 124, 122 114, 118 98 C114 82, 106 68, 100 60 C97 56, 90 59, 92 64 Z" fill="#EAEBF2" opacity="0.92"/>
            <path d="M100 72 Q116 78, 130 82 C134 83, 134 89, 128 89 C114 86, 104 82, 98 78 Z" fill="#EAEBF2" opacity="0.88"/>
          </g>
          <g class="pose-anim-vaqinv-b" filter="url(#${fId})">
            <circle cx="170" cy="56" r="9.5" fill="#FB3B5E"/>
            <path d="M162 66 C148 82, 132 98, 116 110 C102 118, 86 120, 74 122 C68 123, 69 130, 77 129 C98 127, 118 122, 132 112 C148 100, 162 84, 170 72 C173 67, 166 62, 162 66 Z" fill="#FB3B5E" opacity="0.95"/>
            <path d="M166 72 C176 88, 184 108, 190 128 C191 132, 198 131, 196 125 C190 104, 182 84, 172 68 Z" fill="#FB3B5E"/>
          </g>
        </svg>`;
      }
      if (poseId === 'balanza') {
        return `<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg">${defs}${floor}
          <g>
            <circle cx="92" cy="34" r="9.5" fill="#EAEBF2"/>
            <path d="M88 46 C86 64, 86 84, 88 102 L86 132 C85 136, 93 137, 94 132 L98 100 C100 84, 100 64, 98 48 C97 44, 89 44, 88 46 Z" fill="#EAEBF2" opacity="0.92"/>
            <path d="M96 62 Q112 76, 122 86 C126 90, 121 95, 116 91 C106 83, 98 74, 93 68 Z" fill="#EAEBF2" opacity="0.88"/>
          </g>
          <g class="pose-anim-pared-b" filter="url(#${fId})">
            <circle cx="142" cy="36" r="9.5" fill="#FB3B5E"/>
            <path d="M138 48 C142 66, 140 84, 136 98 L138 132 C139 136, 131 137, 130 132 L128 100 C114 96, 100 92, 88 92 C83 92, 84 85, 90 85 C104 85, 118 89, 128 90 C130 76, 130 62, 130 50 C131 46, 137 45, 138 48 Z" fill="#FB3B5E" opacity="0.95"/>
            <path d="M134 56 Q116 50, 102 46 C98 45, 98 51, 103 53 C114 57, 124 61, 131 64 Z" fill="#FB3B5E"/>
          </g>
        </svg>`;
      }
      if (poseId === 'carretilla') {
        return `<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg">${defs}${floor}
          <g>
            <circle cx="58" cy="88" r="9.5" fill="#EAEBF2"/>
            <path d="M68 90 C92 84, 118 76, 144 72 C154 70, 162 72, 166 76 C168 80, 162 84, 152 84 C128 84, 102 92, 74 100 C66 102, 62 93, 68 90 Z" fill="#EAEBF2" opacity="0.92"/>
            <path d="M66 96 C60 108, 56 118, 52 130 C51 134, 58 136, 60 131 C64 120, 68 110, 74 99 Z" fill="#EAEBF2" opacity="0.88"/>
          </g>
          <g class="pose-anim-en4-b" filter="url(#${fId})">
            <circle cx="170" cy="36" r="9.5" fill="#FB3B5E"/>
            <path d="M164 48 C160 66, 158 84, 160 100 L162 132 C163 136, 171 136, 170 131 L168 100 C170 84, 172 66, 172 50 C172 45, 165 45, 164 48 Z" fill="#FB3B5E" opacity="0.95"/>
            <path d="M162 60 C150 66, 138 72, 130 76 C125 78, 128 84, 134 82 C144 78, 154 72, 164 68 Z" fill="#FB3B5E"/>
          </g>
        </svg>`;
      }
      return '';
    }

    function getRandomPosesBatch(count = 4) {
      const pool = ANIMATED_POSES.slice();
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      return pool.slice(0, Math.min(count, pool.length));
    }

    function startRoulettePosePicker() {
      const batch = getRandomPosesBatch(4);
      const firstVoter = state.currentSpinner === 2 ? 2 : 1;
      state.posePickerContext = {
        active: true,
        poses: batch,
        firstVoter,
        voterNum: firstVoter,
        picks: { 1: null, 2: null },
        selectedId: null,
        stage: 'first_pick'
      };
      showScreen('screen-bed-swipes');
      renderPosePickerStep();
    }

    function renderPosePickerStep() {
      const pCtx = state.posePickerContext;
      if (!pCtx || !pCtx.active) return;
      hideAllBedSteps();
      document.getElementById('bed-step-pose-pick').style.display = 'block';
      const voterName = pCtx.voterNum === 1 ? state.p1 : state.p2;
      document.getElementById('pose-pick-pill').innerText = `🔥 POSES N4 · Turno de ${voterName}`;
      document.getElementById('pose-pick-title').innerText = `${voterName}, elige 1 sola pose`;
      document.getElementById('pose-pick-subtitle').innerText = 'Elige en secreto. Si ambos escogen la misma… 🔥';

      pCtx.selectedId = null;
      const confirmBtn = document.getElementById('btn-pose-confirm');
      if (confirmBtn) {
        confirmBtn.disabled = true;
        confirmBtn.style.opacity = '0.45';
        confirmBtn.innerText = pCtx.stage === 'first_pick'
          ? '🔒 Confirmar mi elección'
          : '🔥 VER SI COINCIDIMOS ➔';
      }

      const grid = document.getElementById('pose-pick-grid');
      grid.innerHTML = '';
      pCtx.poses.forEach((pose, idx) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'pose-pick-card';
        card.innerHTML = `
          <div class="pose-pick-svg-box">${getPoseSvgMarkup(pose.id, 'pick' + idx)}</div>
          <div class="pose-pick-name">${pose.name}</div>
        `;
        card.addEventListener('click', () => {
          grid.querySelectorAll('.pose-pick-card').forEach(c => c.classList.remove('selected'));
          card.classList.add('selected');
          pCtx.selectedId = pose.id;
          if (confirmBtn) {
            confirmBtn.disabled = false;
            confirmBtn.style.opacity = '1';
          }
          sound.playTick();
          sound.vibrate(18);
        });
        grid.appendChild(card);
      });
    }

    document.getElementById('btn-pose-confirm').addEventListener('click', () => {
      const pCtx = state.posePickerContext;
      if (!pCtx || !pCtx.active || !pCtx.selectedId) return;
      pCtx.picks[pCtx.voterNum] = pCtx.selectedId;
      sound.playTick();
      sound.vibrate(25);

      const secondVoter = pCtx.firstVoter === 1 ? 2 : 1;
      const firstName = pCtx.firstVoter === 1 ? state.p1 : state.p2;
      const secondName = secondVoter === 1 ? state.p1 : state.p2;

      if (pCtx.stage === 'first_pick') {
        pCtx.stage = 'handoff_to_second';
        hideAllBedSteps();
        document.getElementById('bed-step-handoff').style.display = 'block';
        document.getElementById('bed-handoff-emoji').innerText = '🤫';
        document.getElementById('bed-handoff-title').innerText = `¡Pose elegida, ${firstName}!`;
        document.getElementById('bed-handoff-desc').innerHTML = `Tu elección quedó <b>guardada en secreto</b>.<br><br>Pásale el celular a <b>${secondName}</b> para que elija su favorita entre las mismas 4 poses.`;
        document.getElementById('btn-bed-handoff-next').innerText = `🔥 SOY ${secondName.toUpperCase()} ➔ ELEGIR POSE`;
        return;
      }

      // Both voted — compare picks!
      hideAllBedSteps();
      document.getElementById('bed-step-pose-result').style.display = 'block';
      const isMatch = pCtx.picks[1] && pCtx.picks[1] === pCtx.picks[2];
      const badgeEl = document.getElementById('pose-result-badge');
      const svgEl = document.getElementById('pose-result-svg');
      const emojiEl = document.getElementById('pose-result-emoji');
      const titleEl = document.getElementById('pose-result-title');
      const descEl = document.getElementById('pose-result-desc');

      if (isMatch) {
        const matchedPose = pCtx.poses.find(p => p.id === pCtx.picks[1]) || { id: pCtx.picks[1], name: 'Pose Elegida' };
        if (!state.matchedPoseNames) state.matchedPoseNames = [];
        if (!state.matchedPoseNames.includes(matchedPose.name)) state.matchedPoseNames.push(matchedPose.name);
        badgeEl.innerText = '🔥 ¡MATCH DIRECTO DE POSE! 🔥';
        state.tvLastMatchedPose = { id: matchedPose.id, name: matchedPose.name };
        setTimeout(() => { if (typeof broadcastTvSnapshot === 'function') broadcastTvSnapshot(); }, 20);
        svgEl.innerHTML = getPoseSvgMarkup(matchedPose.id, 'win');
        svgEl.style.display = 'flex';
        emojiEl.style.display = 'none';
        titleEl.innerText = matchedPose.name;
        descEl.innerHTML = `¡Los dos escogieron exactamente <b>${matchedPose.name}</b> en secreto! Si pasan a otro plano hoy, esta pose ya quedó pactada. 😈🔥`;
        sound.playSuccess();
        sound.vibrate([100, 50, 120]);
        triggerConfetti();
      } else {
        badgeEl.innerText = '🔒 SIN COINCIDENCIA ESTA RONDA';
        state.tvLastMatchedPose = null;
        setTimeout(() => { if (typeof broadcastTvSnapshot === 'function') broadcastTvSnapshot(); }, 20);
        svgEl.style.display = 'none';
        svgEl.innerHTML = '';
        emojiEl.innerText = '🤫';
        emojiEl.style.display = 'flex';
        titleEl.innerText = 'Eligieron poses distintas';
        descEl.innerHTML = 'Sus selecciones siguen en secreto para no hacer spoiler.<br><br>Sigan girando en <b>Nivel 4</b> para ver si en la próxima coinciden.';
      }
      saveSession();
    });

    document.getElementById('btn-pose-continue').addEventListener('click', () => {
      state.posePickerContext = null;
      completeDare();
    });

    function getNextMatchBatch(batchSize = 4) {
      const remaining = getUnaskedSwipeableItems();
      if (remaining.length <= batchSize) return remaining.slice();
      // Surface animated pose prototype cards first when available, then match phase priority
      const poseItems = remaining.filter(it => !!it.poseSvgId);
      const otherItems = remaining.filter(it => !it.poseSvgId);
      const preferredOrder = state.currentPhase >= 4 ? [3, 2, 1] : [1, 2, 3];
      const sortedOthers = [];
      preferredOrder.forEach(p => {
        otherItems.filter(it => it.phaseNum === p).forEach(it => sortedOthers.push(it));
      });
      const mixed = [];
      let pIdx = 0;
      let oIdx = 0;
      while (mixed.length < batchSize && (pIdx < poseItems.length || oIdx < sortedOthers.length)) {
        if (pIdx < poseItems.length && (mixed.length === 1 || oIdx >= sortedOthers.length)) {
          mixed.push(poseItems[pIdx++]);
        } else if (oIdx < sortedOthers.length) {
          mixed.push(sortedOthers[oIdx++]);
        }
      }
      return mixed;
    }

    function startRouletteMatchBatch() {
      const batch = getNextMatchBatch(4);
      if (batch.length === 0) {
        const b = document.getElementById('turn-banner-text');
        if (b) b.innerText = '✨ Ya votaron todas las cartas disponibles';
        completeDare();
        return;
      }
      const firstVoter = state.currentSpinner === 2 ? 2 : 1;
      state.bedBatchContext = {
        active: true,
        items: batch,
        firstVoter,
        voterNum: firstVoter,
        stage: 'first_voter',
        cardIdx: 0
      };
      showScreen('screen-bed-swipes');
      hideAllBedSteps();
      document.getElementById('bed-step-tinder-swipe').style.display = 'block';
      renderCurrentTinderCard();
    }

    function getPerspectivePrompt(item, playerNum) {
      if (!item) return '';
      const raw = (playerNum === 1 ? item.p1Ask : item.p2Ask) || item.shortLabel || item.text || '';
      const cleanName = (val, fallback) => {
        const s = (val || '').trim();
        return (!s || /^Jugador\s*[12]$/i.test(s)) ? fallback : s;
      };
      const p1 = cleanName(state.p1, 'él');
      const p2 = cleanName(state.p2, 'ella');
      return raw.replace(/\{p1\}/g, p1).replace(/\{p2\}/g, p2);
    }

    function renderCurrentTinderCard() {
      const ctxBatch = state.bedBatchContext;
      if (!ctxBatch || !ctxBatch.items[ctxBatch.cardIdx]) return;
      const item = ctxBatch.items[ctxBatch.cardIdx];
      const voterName = ctxBatch.voterNum === 1 ? state.p1 : state.p2;
      const phaseNames = { 1: 'Fase 1 · Previa', 2: 'Fase 2 · Acción', 3: 'Fase 3 · Clímax' };

      document.getElementById('tinder-swipe-pill').innerText = `🤫 ${voterName} · Carta ${ctxBatch.cardIdx + 1}/${ctxBatch.items.length}`;
      const poseStage = document.getElementById('tinder-pose-stage');
      const emojiBadge = document.getElementById('tinder-card-emoji');
      const descEl = document.getElementById('tinder-card-desc');
      if (item.poseSvgId && poseStage) {
        document.getElementById('tinder-swipe-cat').innerText = '🔥 Pose Animada · Desliza';
        poseStage.innerHTML = getPoseSvgMarkup(item.poseSvgId);
        poseStage.style.display = 'flex';
        if (emojiBadge) emojiBadge.style.display = 'none';
        if (descEl) descEl.style.display = 'none';
      } else {
        document.getElementById('tinder-swipe-cat').innerText = phaseNames[item.phaseNum] || 'Deseo secreto';
        if (poseStage) { poseStage.style.display = 'none'; poseStage.innerHTML = ''; }
        if (emojiBadge) { emojiBadge.style.display = 'flex'; emojiBadge.innerText = item.emoji; }
        if (descEl) { descEl.style.display = 'block'; descEl.innerText = item.text; }
      }
      document.getElementById('tinder-card-title').innerText = getPerspectivePrompt(item, ctxBatch.voterNum);

      const card = document.getElementById('tinder-swipe-card');
      const stampYes = document.getElementById('tinder-stamp-yes');
      const stampNo = document.getElementById('tinder-stamp-no');
      if (card) {
        card.classList.remove('fly-right', 'fly-left', 'dragging');
        card.style.transform = '';
        card.style.opacity = '';
        card.style.borderColor = '';
      }
      if (stampYes) stampYes.style.opacity = '0';
      if (stampNo) stampNo.style.opacity = '0';
    }

    let _tinderBusy = false;
    function commitTinderSwipe(liked) {
      if (_tinderBusy || !state.bedBatchContext || !state.bedBatchContext.active) return;
      _tinderBusy = true;
      const ctxBatch = state.bedBatchContext;
      const item = ctxBatch.items[ctxBatch.cardIdx];
      if (!state.bedSelectedIds) state.bedSelectedIds = { 1: new Set(), 2: new Set() };
      if (liked && item) {
        state.bedSelectedIds[ctxBatch.voterNum].add(item.id);
      }

      sound.playTick();
      sound.vibrate(liked ? 28 : 15);

      const card = document.getElementById('tinder-swipe-card');
      const stampYes = document.getElementById('tinder-stamp-yes');
      const stampNo = document.getElementById('tinder-stamp-no');
      if (liked && stampYes) stampYes.style.opacity = '1';
      if (!liked && stampNo) stampNo.style.opacity = '1';
      if (card) {
        card.classList.remove('dragging');
        card.classList.add(liked ? 'fly-right' : 'fly-left');
      }

      setTimeout(() => {
        _tinderBusy = false;
        ctxBatch.cardIdx++;
        if (ctxBatch.cardIdx < ctxBatch.items.length) {
          renderCurrentTinderCard();
          return;
        }

        const secondVoter = ctxBatch.firstVoter === 1 ? 2 : 1;
        const firstName = ctxBatch.firstVoter === 1 ? state.p1 : state.p2;
        const secondName = secondVoter === 1 ? state.p1 : state.p2;

        if (ctxBatch.stage === 'first_voter') {
          ctxBatch.stage = 'handoff_to_second';
          hideAllBedSteps();
          document.getElementById('bed-step-handoff').style.display = 'block';
          document.getElementById('bed-handoff-emoji').innerText = '🤫';
          document.getElementById('bed-handoff-title').innerText = `¡Listo, ${firstName}!`;
          document.getElementById('bed-handoff-desc').innerHTML = `Tus ${ctxBatch.items.length} votos quedaron <b>ocultos en secreto</b>.<br><br>Ahora pásale el celular a <b>${secondName}</b> para hacer swipe sobre estas mismas ${ctxBatch.items.length} cartas.`;
          document.getElementById('btn-bed-handoff-next').innerText = `🔥 SOY ${secondName.toUpperCase()} ➔ HACER SWIPE`;
        } else {
          if (!state.bedAskedIds) state.bedAskedIds = new Set();
          ctxBatch.items.forEach(it => state.bedAskedIds.add(it.id));
          ctxBatch.stage = 'saved';
          saveSession();
          const totalSwipes = getAllSwipeableItems().length;
          const votedSwipes = state.bedAskedIds.size;
          hideAllBedSteps();
          document.getElementById('bed-step-handoff').style.display = 'block';
          document.getElementById('bed-handoff-emoji').innerText = '🔒';
          document.getElementById('bed-handoff-title').innerText = '¡Match Secreto Guardado!';
          document.getElementById('bed-handoff-desc').innerHTML = `Ya votaron <b>${votedSwipes} de ${totalSwipes}</b> deseos en secreto.<br><br>Al final de la partida se revelarán sus <b>Matches Directos</b> junto con las opciones que queden.`;
          document.getElementById('btn-bed-handoff-next').innerText = '🎲 SEGUIR EN LA RULETA ➔';
          sound.playSuccess();
        }
      }, 220);
    }

    (function initTinderCardDrag() {
      const card = document.getElementById('tinder-swipe-card');
      const btnYes = document.getElementById('btn-tinder-yes');
      const btnNo = document.getElementById('btn-tinder-no');
      if (btnYes) btnYes.addEventListener('click', () => commitTinderSwipe(true));
      if (btnNo) btnNo.addEventListener('click', () => commitTinderSwipe(false));
      if (!card) return;

      let startX = 0;
      let curX = 0;
      let dragging = false;

      card.addEventListener('pointerdown', (e) => {
        if (_tinderBusy || !state.bedBatchContext || !state.bedBatchContext.active) return;
        dragging = true;
        startX = e.clientX;
        curX = 0;
        card.classList.add('dragging');
        if (card.setPointerCapture) {
          try { card.setPointerCapture(e.pointerId); } catch (_) {}
        }
      });

      card.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        curX = e.clientX - startX;
        const rot = curX * 0.065;
        card.style.transform = `translateX(${curX}px) rotate(${rot}deg)`;
        const stampYes = document.getElementById('tinder-stamp-yes');
        const stampNo = document.getElementById('tinder-stamp-no');
        const ratio = Math.min(1, Math.abs(curX) / 85);
        if (curX > 12) {
          if (stampYes) stampYes.style.opacity = String(ratio);
          if (stampNo) stampNo.style.opacity = '0';
          card.style.borderColor = 'rgba(33, 208, 124, 0.75)';
        } else if (curX < -12) {
          if (stampNo) stampNo.style.opacity = String(ratio);
          if (stampYes) stampYes.style.opacity = '0';
          card.style.borderColor = 'rgba(251, 59, 94, 0.85)';
        } else {
          if (stampYes) stampYes.style.opacity = '0';
          if (stampNo) stampNo.style.opacity = '0';
          card.style.borderColor = '';
        }
      });

      const endDrag = () => {
        if (!dragging) return;
        dragging = false;
        card.classList.remove('dragging');
        if (Math.abs(curX) >= 72) {
          commitTinderSwipe(curX > 0);
        } else {
          card.style.transform = '';
          card.style.borderColor = '';
          const stampYes = document.getElementById('tinder-stamp-yes');
          const stampNo = document.getElementById('tinder-stamp-no');
          if (stampYes) stampYes.style.opacity = '0';
          if (stampNo) stampNo.style.opacity = '0';
        }
      };

      card.addEventListener('pointerup', endDrag);
      card.addEventListener('pointercancel', endDrag);
    })();

    function getFinaleCategoriesList() {
      const asked = state.bedAskedIds || new Set();
      const list = [];
      BED_CATEGORIES.forEach(cat => {
        if (cat.isLimit) {
          list.push(cat);
        } else {
          const remainingItems = cat.items.filter(it => !asked.has(it.id));
          if (remainingItems.length > 0) {
            list.push({ ...cat, items: remainingItems });
          }
        }
      });
      return list;
    }

    function showBedSwipesScreen() {
      unlockRoomMode();
      state.bedBatchContext = null;
      showScreen('screen-bed-swipes');
      sound.playGong();
      sound.vibrate([80, 40, 120]);
      hideAllBedSteps();
      const askedCount = (state.bedAskedIds && state.bedAskedIds.size) || 0;
      const unaskedCount = getUnaskedSwipeableItems().length;

      document.getElementById('bed-intro-badge').innerText = '🔥 Etapa Final Sin Filtro';
      document.getElementById('bed-intro-emoji').innerText = '😈';
      document.getElementById('bed-intro-title').innerText = 'El Menú de Esta Noche';

      if (askedCount > 0 && unaskedCount > 0) {
        document.getElementById('bed-intro-desc').innerHTML = `Ya votaron <b>${askedCount} deseos</b> en la ruleta.<br><br>Solo quedan <b>${unaskedCount} opciones</b> restantes y sus límites rápidos para revelar todos sus <b>Matches Directos</b>.`;
        document.getElementById('btn-start-bed-swipes').innerText = `🔥 VOTAR LAS ${unaskedCount} RESTANTES ➔`;
      } else if (askedCount > 0 && unaskedCount === 0) {
        document.getElementById('bed-intro-desc').innerHTML = `¡Ya votaron <b>todos los deseos (${askedCount})</b> durante la ruleta!<br><br>Solo falta marcar sus límites rápidos para revelar todos sus <b>Matches Directos</b>.`;
        document.getElementById('btn-start-bed-swipes').innerText = '🔒 LÍMITES Y VER MATCHES ➔';
      } else {
        document.getElementById('bed-intro-desc').innerHTML = '<b>Ordenado paso a paso (Previa ➔ Acción ➔ Clímax):</b><br>Primero elige uno en secreto sus deseos y luego el otro.<br><br><b>Al instante verán únicamente los Matches Directos en los que ambos coincidieron.</b>';
        document.getElementById('btn-start-bed-swipes').innerText = '🔥 ELEGIR NUESTROS DESEOS ➔';
      }
      document.getElementById('bed-step-intro').style.display = 'block';
    }

    document.getElementById('btn-start-bed-swipes').addEventListener('click', () => {
      sound.playTick();
      state.bedBatchContext = null;
      state.bedActiveCategories = getFinaleCategoriesList();
      if (state.gameMode === 'async_guest') {
        state.bedStageMode = 'async_select_p2';
        state.bedCatIdx = 0;
        hideAllBedSteps();
        document.getElementById('bed-step-write').style.display = 'block';
        renderBedCategoryStep();
        return;
      }
      state.bedStageMode = 'select_p2';
      state.bedCatIdx = 0;
      if (!state.bedSelectedIds) state.bedSelectedIds = { 1: new Set(), 2: new Set() };
      if (!state.bedLimitIds) state.bedLimitIds = { 1: new Set(), 2: new Set() };
      if (!state.bedCustomDislike) state.bedCustomDislike = { 1: '', 2: '' };
      hideAllBedSteps();
      document.getElementById('bed-step-write').style.display = 'block';
      renderBedCategoryStep();
    });

    function getActiveBedPlayerNum() {
      if (state.bedStageMode === 'select_p1' || state.bedStageMode === 'async_select_p1') return 1;
      return 2;
    }

    function renderBedCategoryStep() {
      const activeCats = (state.bedActiveCategories && state.bedActiveCategories.length)
        ? state.bedActiveCategories
        : BED_CATEGORIES;
      const cat = activeCats[state.bedCatIdx];
      const playerNum = getActiveBedPlayerNum();
      const playerName = playerNum === 2 ? state.p2 : state.p1;

      document.getElementById('bed-write-pill').innerText = `🤫 Turno de ${playerName} • ${state.bedCatIdx + 1}/${activeCats.length}`;
      document.getElementById('bed-write-tag').innerText = cat.tag;
      document.getElementById('bed-write-title').innerText = cat.title;
      document.getElementById('bed-write-subtitle').innerText = cat.subtitle;

      const listContainer = document.getElementById('bed-fetish-options');
      listContainer.innerHTML = '';
      listContainer.scrollTop = 0;

      const targetSet = cat.isLimit ? state.bedLimitIds[playerNum] : state.bedSelectedIds[playerNum];

      cat.items.forEach(item => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'fetish-option-btn' + (cat.isLimit ? ' limit-mode' : '') + (targetSet.has(item.id) ? ' selected' : '');
        btn.innerHTML = `
          <div style="display:flex; align-items:center; gap:10px; flex:1;">
            ${item.poseSvgId ? `<div class="fetish-pose-thumb">${getPoseSvgMarkup(item.poseSvgId, 'menu_' + item.id)}</div>` : `<span style="font-size:22px;">${item.emoji}</span>`}
            <span style="font-size:15.5px; font-weight:850;">${cat.isLimit ? (item.shortLabel || item.text) : getPerspectivePrompt(item, playerNum)}</span>
          </div>
          <div class="fetish-check-circle">✓</div>
        `;
        btn.addEventListener('click', () => {
          if (targetSet.has(item.id)) {
            targetSet.delete(item.id);
            btn.classList.remove('selected');
          } else {
            targetSet.add(item.id);
            btn.classList.add('selected');
          }
          sound.playTick();
          sound.vibrate(15);
        });
        listContainer.appendChild(btn);
      });

      const dislikeWrap = document.getElementById('bed-custom-dislike-wrap');
      const dislikeInput = document.getElementById('bed-custom-dislike-input');
      if (cat.isLimit) {
        dislikeWrap.style.display = 'block';
        dislikeInput.value = state.bedCustomDislike[playerNum] || '';
        if (state.bedStageMode === 'async_select_p1') {
          document.getElementById('btn-bed-save-prompt').innerText = `🔒 Encriptar y Crear Link para ${state.p2} ➔`;
        } else if (state.bedStageMode === 'async_select_p2') {
          document.getElementById('btn-bed-save-prompt').innerText = '🔥 ¡DESBLOQUEAR NUESTRO MATCH! ➔';
        } else {
          document.getElementById('btn-bed-save-prompt').innerText = playerNum === 2
            ? `Guardar y Pasar a ${state.p1} ➔`
            : '🔥 ¡VER NUESTRO MENÚ DE ESTA NOCHE! ➔';
        }
      } else {
        dislikeWrap.style.display = 'none';
        document.getElementById('btn-bed-save-prompt').innerText = 'Siguiente ➔';
      }
    }

    document.getElementById('btn-bed-save-prompt').addEventListener('click', () => {
      const activeCats = (state.bedActiveCategories && state.bedActiveCategories.length)
        ? state.bedActiveCategories
        : BED_CATEGORIES;
      const cat = activeCats[state.bedCatIdx];
      const playerNum = getActiveBedPlayerNum();

      if (cat.isLimit) {
        state.bedCustomDislike[playerNum] = document.getElementById('bed-custom-dislike-input').value.trim();
      }

      sound.playTick();
      sound.vibrate(25);

      state.bedCatIdx++;
      if (state.bedCatIdx < activeCats.length) {
        renderBedCategoryStep();
      } else {
        const hadRouletteVotes = state.bedAskedIds && state.bedAskedIds.size > 0;
        if (!hadRouletteVotes && state.bedSelectedIds[playerNum].size === 0) {
        }

        if (state.bedStageMode === 'async_select_p1') {
          // Jugador 1 terminó en su celular -> Generar link de invitación para Jugador 2
          const token = encodeUrlPayload({
            p1: state.p1,
            p2: state.p2,
            s1: [...state.bedSelectedIds[1]],
            l1: [...state.bedLimitIds[1]],
            d1: state.bedCustomDislike[1] || ''
          });
          state.generatedInviteUrl = `${getCleanBaseUrl()}?invite=${token}`;
          state.bedStageMode = 'async_share_link';
          hideAllBedSteps();
          document.getElementById('bed-step-async-share').style.display = 'block';
          document.getElementById('async-share-title').innerText = `¡Listo para enviar a ${state.p2}!`;
          document.getElementById('async-share-desc').innerHTML = `Tus elecciones quedaron <b>ocultas hasta que ambos voten</b>.<br><br>Envíale el reto a <b>${escapeHtml(state.p2)}</b> por WhatsApp. Cuando elija las suyas, a ambos se les desbloqueará el <b>Match Directo</b>.`;
          sound.playSuccess();
          saveSession();
        } else if (state.bedStageMode === 'select_p2') {
          state.bedStageMode = 'handoff_to_select_p1';
          hideAllBedSteps();
          document.getElementById('bed-step-handoff').style.display = 'block';
          document.getElementById('bed-handoff-emoji').innerText = '🤫';
          document.getElementById('bed-handoff-title').innerText = `¡Listo el turno de ${state.p2}!`;
          document.getElementById('bed-handoff-desc').innerHTML = `Tus deseos quedaron guardados en secreto.<br><br>Ahora pásale el celular a <b>${escapeHtml(state.p1)}</b> para que elija los suyos y se revele de inmediato <b>El Menú de Esta Noche</b>.`;
          document.getElementById('btn-bed-handoff-next').innerText = `🔥 SOY ${state.p1.toUpperCase()} ➔ ELEGIR MIS DESEOS`;
          saveSession();
        } else {
          // Tanto select_p1 presencial como async_select_p2 van directo a resultados
          renderBedMenuResults();
        }
      }
    });

    document.getElementById('btn-bed-handoff-next').addEventListener('click', () => {
      sound.playTick();
      const pCtx = state.posePickerContext;
      if (pCtx && pCtx.active && pCtx.stage === 'handoff_to_second') {
        pCtx.stage = 'second_pick';
        pCtx.voterNum = pCtx.firstVoter === 1 ? 2 : 1;
        renderPosePickerStep();
        return;
      }
      const ctxBatch = state.bedBatchContext;
      if (ctxBatch && ctxBatch.active) {
        if (ctxBatch.stage === 'handoff_to_second') {
          ctxBatch.stage = 'second_voter';
          ctxBatch.voterNum = ctxBatch.firstVoter === 1 ? 2 : 1;
          ctxBatch.cardIdx = 0;
          hideAllBedSteps();
          document.getElementById('bed-step-tinder-swipe').style.display = 'block';
          renderCurrentTinderCard();
          return;
        }
        if (ctxBatch.stage === 'saved') {
          state.bedBatchContext = null;
          completeDare();
          return;
        }
      }
      state.bedStageMode = 'select_p1';
      state.bedCatIdx = 0;
      hideAllBedSteps();
      document.getElementById('bed-step-write').style.display = 'block';
      renderBedCategoryStep();
    });

    // Botones de compartir en Modo Asíncrono (Paso 1 -> Jugador 2)
    document.getElementById('btn-async-send-wa').addEventListener('click', () => {
      const url = state.generatedInviteUrl;
      const msg = `Hola ${state.p2} 😈 Ya marqué en secreto mis deseos para cuando nos veamos. Entra aquí, elige los tuyos en 1 minuto y descubramos en qué hicimos Match directo 🔒👇\n${url}`;
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
    });

    document.getElementById('btn-async-copy-link').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      try {
        await navigator.clipboard.writeText(state.generatedInviteUrl);
        btn.innerText = '✅ ¡Enlace Copiado!';
        sound.playSuccess();
        setTimeout(() => { btn.innerText = '📋 Copiar Enlace Secreto'; }, 2500);
      } catch (err) {
        prompt('Copia este enlace secreto:', state.generatedInviteUrl);
      }
    });

    document.getElementById('btn-async-back-home').addEventListener('click', () => {
      showScreen('screen-setup');
    });

    function getAllSwipeableItems() {
      const list = [];
      BED_CATEGORIES.forEach(cat => {
        if (!cat.isLimit) {
          cat.items.forEach(it => list.push({ ...it, phaseNum: cat.phaseNum }));
        }
      });
      return list;
    }

    function calculateCrazeBadge(playerNum) {
      const chosenIds = state.bedSelectedIds[playerNum];
      const allItems = getAllSwipeableItems();
      let points = 0;
      let maxPoints = 0;
      allItems.forEach(it => {
        const w = it.craze || 2;
        maxPoints += w;
        if (chosenIds.has(it.id)) points += w;
      });
      const rawRatio = maxPoints > 0 ? (points / maxPoints) : 0;
      const pct = points === 0 ? 0 : Math.min(100, Math.round(rawRatio * 100));
      let label = 'Sin selecciones';
      if (pct >= 80) label = 'Sin Filtro 🔥🔥🔥';
      else if (pct >= 55) label = 'Intenso 🔥🔥';
      else if (pct >= 30) label = 'Picante 🔥';
      else if (pct > 0) label = 'Suave ✨';
      return `${pct}% • ${label}`;
    }

    function formatLimitsForPlayer(playerNum) {
      const limitCat = BED_CATEGORIES.find(c => c.isLimit);
      const selectedTexts = limitCat.items
        .filter(it => state.bedLimitIds[playerNum].has(it.id) && it.id !== 'c_nolimit')
        .map(it => it.shortLabel || it.text);
      const custom = state.bedCustomDislike[playerNum];
      const parts = [];
      if (selectedTexts.length > 0) parts.push(selectedTexts.join(', '));
      if (custom) parts.push(`"${custom}"`);
      return parts.length > 0 ? parts.join(' • ') : '¡Cero límites marcados hoy!';
    }

    function renderBedMenuResults() {
      state.bedStageMode = 'results';
      hideAllBedSteps();
      document.getElementById('bed-step-results').style.display = 'block';
      setTimeout(() => { if (typeof broadcastTvSnapshot === 'function') broadcastTvSnapshot(); }, 20);
      document.getElementById('bed-random-spotlight').style.display = 'none';

      // Mostrar botón de retorno por WhatsApp si viene de invitación asíncrona
      const returnBox = document.getElementById('bed-async-return-box');
      const btnReturnWa = document.getElementById('btn-bed-share-match-wa');
      if (returnBox && btnReturnWa) {
        if (state.gameMode === 'async_guest') {
          returnBox.style.display = 'block';
          btnReturnWa.innerText = `📲 ENVIARLE EL MATCH A ${state.p1.toUpperCase()} POR WHATSAPP ➔`;
        } else {
          returnBox.style.display = 'none';
        }
      }

      sound.playSuccess();
      sound.vibrate([100, 50, 100, 50, 220]);

      const allItems = getAllSwipeableItems();
      const setP2 = state.bedSelectedIds[2];
      const setP1 = state.bedSelectedIds[1];

      const mutualItems = allItems.filter(it => setP2.has(it.id) && setP1.has(it.id));

      state.bedAllPoolForRandom = mutualItems;
      const pickBtnEl = document.getElementById('btn-bed-pick-random');
      if (pickBtnEl) pickBtnEl.style.display = mutualItems.length ? '' : 'none';

      document.getElementById('craze-name-p2').innerText = `Intensidad de ${state.p2}`;
      document.getElementById('craze-val-p2').innerText = calculateCrazeBadge(2);
      document.getElementById('craze-name-p1').innerText = `Intensidad de ${state.p1}`;
      document.getElementById('craze-val-p1').innerText = calculateCrazeBadge(1);

      const step1Matches = mutualItems.filter(it => it.phaseNum === 1);
      const step2Matches = mutualItems.filter(it => it.phaseNum === 2);
      const step3Matches = mutualItems.filter(it => it.phaseNum === 3);

      function renderStepChips(containerId, list, emptyMsg) {
        const container = document.getElementById(containerId);
        if (!container) return;
        container.innerHTML = '';
        if (list.length > 0) {
          list.forEach(it => {
            const pill = document.createElement('div');
            pill.className = 'big-fetish-pill match-pill';
            pill.innerHTML = `<span>${it.emoji}</span><span>${it.shortLabel || it.text}</span>`;
            pill.addEventListener('click', () => {
              pill.classList.toggle('done');
              sound.playTick();
              sound.vibrate(20);
            });
            container.appendChild(pill);
          });
        } else {
          container.innerHTML = `<div style="font-size:13.5px; color:#cbd5e1; font-weight:700; padding:4px 0;">${emptyMsg}</div>`;
        }
      }

      renderStepChips('bed-step1-chips', step1Matches, '¡Fluyan libremente en el calentamiento! ✨');
      renderStepChips('bed-step2-chips', step2Matches, '¡Déjense llevar según el ritmo del momento! 🔥');
      renderStepChips('bed-step3-chips', step3Matches, '¡Terminen como más rico se sienta al final! 💥');

      document.getElementById('bed-limits-box').innerHTML = `
        <div style="font-weight: 900; color: #F5B915; margin-bottom: 5px; text-transform: uppercase; font-size: 11.5px;">🚫 PRECAUCIONES / LÍNEA ROJA (LO QUE NO LES GUSTA):</div>
        <div style="margin-bottom: 4px;">• <b>${state.p2}:</b> ${formatLimitsForPlayer(2)}</div>
        <div>• <b>${state.p1}:</b> ${formatLimitsForPlayer(1)}</div>
      `;

      saveSession();
    }

    const btnShareMatchWa = document.getElementById('btn-bed-share-match-wa');
    if (btnShareMatchWa) {
      btnShareMatchWa.addEventListener('click', () => {
        const matchToken = encodeUrlPayload({
          p1: state.p1,
          p2: state.p2,
          s1: [...state.bedSelectedIds[1]],
          s2: [...state.bedSelectedIds[2]],
          l1: [...state.bedLimitIds[1]],
          l2: [...state.bedLimitIds[2]],
          d1: state.bedCustomDislike[1] || '',
          d2: state.bedCustomDislike[2] || ''
        });
        const matchUrl = `${getCleanBaseUrl()}?match=${matchToken}`;
        const msg = `🔥 ¡Listo ${state.p1}! Ya elegí mis deseos y desbloqueé nuestro Match Directo. Mira en todo lo que coincidimos 😈👇\n${matchUrl}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
      });
    }

    document.getElementById('btn-bed-pick-random').addEventListener('click', () => {
      if (!state.bedAllPoolForRandom || state.bedAllPoolForRandom.length === 0) return;
      const chosen = state.bedAllPoolForRandom[Math.floor(Math.random() * state.bedAllPoolForRandom.length)];
      const spot = document.getElementById('bed-random-spotlight');
      const text = document.getElementById('bed-spotlight-text');
      spot.style.display = 'block';
      text.innerText = `${chosen.emoji} ${chosen.shortLabel || chosen.text}`;
      sound.playSuccess();
      sound.vibrate([60, 30, 80]);
    });

    document.getElementById('btn-bed-back-wheel').addEventListener('click', () => {
      sound.playTick();
      if (state.gameMode === 'async' || state.gameMode === 'async_guest') {
        showScreen('screen-setup');
      } else {
        showScreen('screen-wheel');
      }
    });

    
    /* =========================================================
       MODO REMOTO WHATSAPP CON BLINDAJE DE IDENTIDAD
       ========================================================= */
    const REMOTE_DARES = [
      // Nivel 1: Rompehielo & Pistas Clandestinas
      {
        phase: 1,
        phaseName: 'Ronda 1 • Rompehielo Clandestino',
        emoji: '📸',
        title: 'Foto de Entorno / Trago (1 Vista)',
        desc: 'Muestra en plano cerrado lo que estás tomando o la vista más relajante que tengas ahora mismo. Cero rostros ni ubicaciones delatables.'
      },
      {
        phase: 1,
        phaseName: 'Ronda 1 • Rompehielo Clandestino',
        emoji: '🦶',
        title: 'Detalle de Pies o Calzado (1 Vista)',
        desc: 'Plano cerrado de tus pies descalzos o tu calzado favorito de salir. Sin mostrar nada más.'
      },
      {
        phase: 1,
        phaseName: 'Ronda 1 • Rompehielo Clandestino',
        emoji: '🎵',
        title: 'La Canción en Bucle',
        desc: 'Envía por chat el nombre de la canción exacta que pondrías en el carro si pasara por ti ahora mismo.'
      },
      {
        phase: 1,
        phaseName: 'Ronda 1 • Rompehielo Clandestino',
        emoji: '📱',
        title: 'Pantallazo de Emojis Recientes',
        desc: 'Captura de pantalla de tus 6 emojis más usados recientemente sin dar ninguna explicación.'
      },
      {
        phase: 1,
        phaseName: 'Ronda 1 • Rompehielo Clandestino',
        emoji: '🤫',
        title: 'Dilema del Primer Pensamiento',
        desc: 'Confiesa en 1 frase corta qué fue lo más raro o curioso que pensaste de mí antes de que empezáramos a hablar.'
      },
      {
        phase: 1,
        phaseName: 'Ronda 1 • Rompehielo Clandestino',
        emoji: '☕',
        title: 'El Gusto Culposo Clandestino',
        desc: '¿Cuál es esa comida, serie o hábito nocturno que nadie sospecharía jamás que te fascina?'
      },

      // Nivel 2: Tensión en Plano Cerrado (Sin Rostros ni Tatuajes)
      {
        phase: 2,
        phaseName: 'Ronda 2 • Tensión en Plano Cerrado',
        emoji: '🫦',
        title: 'Plano Cerrado de Labios (1 Vista)',
        desc: 'Foto efímera enfocando únicamente tus labios con luz tenue o mordiéndote suave. Prohibido mostrar nariz u ojos.'
      },
      {
        phase: 2,
        phaseName: 'Ronda 2 • Tensión en Plano Cerrado',
        emoji: '🤚',
        title: 'Detalle de Cuello o Clavícula (1 Vista)',
        desc: 'Foto efímera de tu cuello o de tu mano sosteniendo una copa/taza. Prohibido que aparezcan tatuajes identificables.'
      },
      {
        phase: 2,
        phaseName: 'Ronda 2 • Tensión en Plano Cerrado',
        emoji: '👗',
        title: 'Textura de Prenda / Piel (1 Vista)',
        desc: 'Plano cerrado macro de la tela o ropa que tienes puesta hoy, sintiendo la cercanía con la piel.'
      },
      {
        phase: 2,
        phaseName: 'Ronda 2 • Tensión en Plano Cerrado',
        emoji: '👤',
        title: 'Silueta a Contraluz (1 Vista)',
        desc: 'Foto efímera de tu sombra o silueta contra una pared o luz de fondo. Cero rasgos faciales visibles.'
      },
      {
        phase: 2,
        phaseName: 'Ronda 2 • Tensión en Plano Cerrado',
        emoji: '🔥',
        title: 'Dilema de Polaridad',
        desc: '¿Prefieres a alguien que pida permiso con timidez para cada paso o a alguien que lea tus señales y tome la iniciativa con firmeza?'
      },
      {
        phase: 2,
        phaseName: 'Ronda 2 • Tensión en Plano Cerrado',
        emoji: '⚡',
        title: 'Punto Débil Inconfesable',
        desc: '¿Qué caricia o mirada en una cita te desarma por completo y te deja sin ninguna defensa?'
      },
      {
        phase: 2,
        phaseName: 'Ronda 2 • Tensión en Plano Cerrado',
        emoji: '🪞',
        title: 'Reflejo Parcial en el Espejo (1 Vista)',
        desc: 'Foto efímera en el espejo con luz tenue enfocando de hombros hacia abajo. Cero rostro, cero detalles de fondo.'
      },
      {
        phase: 2,
        phaseName: 'Ronda 2 • Tensión en Plano Cerrado',
        emoji: '🤫',
        title: 'El Susurro por Escrito',
        desc: 'Si estuviéramos sentados a 10 centímetros el uno del otro en este segundo con música baja, ¿qué me dirías al oído?'
      }
    ];

    state.remote = {
      round: 1,
      turnPlayer: 2, // 2 = Ella empieza
      dareIdx: 0,
      v1: null,
      v2: null
    };

    function startRemoteMode(isInitFromSetup = true) {
      state.gameMode = 'async';
      state.gameStarted = true;
      if (isInitFromSetup) {
        state.remote.round = 1;
        state.remote.turnPlayer = 2; // Ella empieza
        state.remote.dareIdx = Math.floor(Math.random() * 6);
        state.remote.v1 = null;
        state.remote.v2 = null;
      }
      showScreen('screen-remote');
      renderRemoteDare();
      sound.playSuccess();
    }

    function renderRemoteDare() {
      const dare = REMOTE_DARES[state.remote.dareIdx % REMOTE_DARES.length];
      const activePlayerName = state.remote.turnPlayer === 2 ? state.p2 : state.p1;
      const otherPlayerName = state.remote.turnPlayer === 2 ? state.p1 : state.p2;

      document.getElementById('remote-round-label').innerText = `RONDA ${state.remote.round} • ${dare.phase === 1 ? 'ROMPEHIELO CLANDESTINO' : 'TENSIÓN EN PLANO CERRADO'}`;
      document.getElementById('remote-player-label').innerText = `🎲 Turno de ${activePlayerName}`;

      document.getElementById('remote-challenge-emoji').innerText = dare.emoji;
      document.getElementById('remote-challenge-title').innerText = dare.title;
      document.getElementById('remote-challenge-desc').innerText = dare.desc;

      document.getElementById('btn-remote-open-wa').innerText = `📲 CUMPLIR EN WHATSAPP ➔`;
      document.getElementById('btn-remote-pass-turn').innerText = `✅ Pasar a ${otherPlayerName} ➔`;

      // Hide vote box by default on new dare
      document.getElementById('remote-vote-box').style.display = 'none';
      saveSession();
    }

    function swapRemoteDare() {
      const currentPhase = state.remote.round >= 3 ? 2 : (state.remote.round === 2 ? (Math.random() < 0.5 ? 1 : 2) : 1);
      const candidates = REMOTE_DARES.filter(d => d.phase === currentPhase);
      const chosen = candidates[Math.floor(Math.random() * candidates.length)];
      state.remote.dareIdx = REMOTE_DARES.indexOf(chosen);
      sound.playTick();
      renderRemoteDare();
    }

    function passRemoteTurn() {
      const prevPlayerName = state.remote.turnPlayer === 2 ? state.p2 : state.p1;
      state.remote.turnPlayer = state.remote.turnPlayer === 2 ? 1 : 2;
      state.remote.round++;

      // Pick next dare according to round progression
      const targetPhase = state.remote.round >= 3 ? 2 : 1;
      const candidates = REMOTE_DARES.filter(d => d.phase === targetPhase);
      const chosen = candidates[Math.floor(Math.random() * candidates.length)];
      state.remote.dareIdx = REMOTE_DARES.indexOf(chosen);

      const nextPlayerName = state.remote.turnPlayer === 2 ? state.p2 : state.p1;

      // Encode remote token into URL
      const token = encodeUrlPayload({
        p1: state.p1,
        p2: state.p2,
        rnd: state.remote.round,
        tp: state.remote.turnPlayer,
        didx: state.remote.dareIdx,
        v1: state.remote.v1,
        v2: state.remote.v2
      });
      const shareUrl = `${getCleanBaseUrl()}?rem=${token}`;

      const msg = `¡Reto cumplido en modo blindaje! 🛡️🔥 Ahora te toca a ti ${nextPlayerName}, entra aquí para ver tu reto y no te eches para atrás 👇\n${shareUrl}`;
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');

      sound.playSuccess();
      renderRemoteDare();
    }

    // Button Listeners for Screen-Remote
    document.getElementById('btn-remote-open-wa').addEventListener('click', () => {
      const dare = REMOTE_DARES[state.remote.dareIdx % REMOTE_DARES.length];
      const otherName = state.remote.turnPlayer === 2 ? state.p1 : state.p2;
      const msg = `🛡️ [Blindaje de Identidad] Cumplo el reto: "${dare.title}" 😈\n(Recuerda: solo plano cerrado en 1 vista, cero rostros ni tatuajes)`;
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
    });

    document.getElementById('btn-remote-swap-dare').addEventListener('click', swapRemoteDare);
    document.getElementById('btn-remote-pass-turn').addEventListener('click', () => {
      if (mp.active) {
        sendMultiplayerMessage({ type: 'CHALLENGE_DONE', spinner: state.currentSpinner });
        sound.playSuccess();
        sound.vibrate([100, 50, 150]);
        triggerConfetti();

        state.currentSpinner = state.currentSpinner === 1 ? 2 : 1;
        state.spinsCount++;
        state.daresCompleted++;
        updateTrackerUI();

        setTimeout(() => {
          showScreen('screen-wheel');
          drawWheel(state.currentAngle);
          updateTurnBannerUI();
        }, 1200);
      } else {
        passRemoteTurn();
      }
    });

    document.getElementById('btn-remote-trigger-vote').addEventListener('click', () => {
      const box = document.getElementById('remote-vote-box');
      box.style.display = box.style.display === 'none' ? 'block' : 'none';
      sound.playTick();
    });

    function voteRemoteVideocall(choice) {
      const playerNum = state.remote.turnPlayer === 2 ? 2 : 1;
      if (playerNum === 2) state.remote.v2 = choice;
      else state.remote.v1 = choice;

      document.getElementById('remote-vote-buttons-wrap').style.display = 'none';

      // Check for mutual match
      if (state.remote.v1 === true && state.remote.v2 === true) {
        document.getElementById('remote-vote-match-success').style.display = 'block';
        document.getElementById('remote-vote-match-pass').style.display = 'none';
        sound.playSuccess();
        sound.vibrate([100, 50, 100, 50, 200]);
      } else if (state.remote.v1 !== null && state.remote.v2 !== null) {
        // Both voted, but at least one was false
        document.getElementById('remote-vote-match-success').style.display = 'none';
        document.getElementById('remote-vote-match-pass').style.display = 'block';
        sound.playTick();
      } else {
        // One person voted, pass URL to other
        const otherName = playerNum === 2 ? state.p1 : state.p2;
        const token = encodeUrlPayload({
          p1: state.p1,
          p2: state.p2,
          rnd: state.remote.round,
          tp: playerNum === 2 ? 1 : 2,
          didx: state.remote.dareIdx,
          v1: state.remote.v1,
          v2: state.remote.v2
        });
        const shareUrl = `${getCleanBaseUrl()}?rem=${token}`;
        const msg = `🔒 Ya dejé mi voto secreto sobre la videollamada privada... Entra aquí a votar tú en secreto y descubramos si se desbloquea 👇\n${shareUrl}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
      }
    }

    document.getElementById('btn-remote-vote-yes').addEventListener('click', () => voteRemoteVideocall(true));
    document.getElementById('btn-remote-vote-no').addEventListener('click', () => voteRemoteVideocall(false));

    document.getElementById('btn-remote-call-wa').addEventListener('click', () => {
      sound.playSuccess();
      window.open('https://wa.me/', '_blank');
    });

    document.getElementById('btn-remote-go-bed').addEventListener('click', () => {
      showBedSwipesScreen();
    });

    // Support URL param ?rem=...
    function checkUrlRemoteToken() {
      const params = new URLSearchParams(window.location.search);
      const remToken = params.get('rem');
      if (remToken) {
        const data = decodeUrlPayload(remToken);
        if (data && data.p1) {
          state.p1 = cleanName(data.p1, 'Persona 1');
          state.p2 = cleanName(data.p2, 'Persona 2');
          state.remote.round = data.rnd || 1;
          state.remote.turnPlayer = data.tp || 1;
          state.remote.dareIdx = data.didx || 0;
          state.remote.v1 = data.v1 !== undefined ? data.v1 : null;
          state.remote.v2 = data.v2 !== undefined ? data.v2 : null;
          state.gameMode = 'async';
          state.gameStarted = true;
          window.history.replaceState({}, document.title, window.location.pathname);
          showScreen('screen-remote');
          renderRemoteDare();

          // Check if both had voted
          if (state.remote.v1 === true && state.remote.v2 === true) {
            document.getElementById('remote-vote-box').style.display = 'block';
            document.getElementById('remote-vote-buttons-wrap').style.display = 'none';
            document.getElementById('remote-vote-match-success').style.display = 'block';
          }
          return true;
        }
      }
      return false;
    }

    
    /* =========================================================
       LOBBY & MULTIPLAYER EVENT LISTENERS
       ========================================================= */
    const btnLobbyShare = document.getElementById('btn-lobby-share-wa');
    if (btnLobbyShare) {
      btnLobbyShare.addEventListener('click', () => {
        const shareUrl = getShareUrl(mp.room);
        const msg = '¡Te reto a una partida de Ruleta en vivo conmigo! 🎲🔥 Entra aquí para sincronizar nuestras pantallas:\n' + shareUrl;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(shareUrl).then(() => {
            alert('¡Link de la sala copiado!\n\n' + shareUrl + '\n\nPégalo en el chat de WhatsApp.');
          }).catch(() => {
            window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank');
          });
        } else {
          window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank');
        }
      });
    }

    const btnLobbyStartNow = document.getElementById('btn-lobby-start-now');
    if (btnLobbyStartNow) {
      btnLobbyStartNow.addEventListener('click', () => {
        state.gameStarted = true;
        showScreen('screen-wheel');
        drawWheel(state.currentAngle);
        updateTurnBannerUI();
      });
    }

    const btnGuestJoin = document.getElementById('btn-guest-join-now');
    if (btnGuestJoin) {
      btnGuestJoin.addEventListener('click', () => {
        const input = document.getElementById('input-guest-name');
        const name = input ? (input.value.trim() || 'Persona 2') : 'Persona 2';
        state.p2 = cleanName(name, 'Persona 2');
        state.gameStarted = true;
        initMultiplayer(mp.room, 'guest', () => {
          sendMultiplayerMessage({ type: 'JOIN', name: name });
        });
      });
    }

    // Floating reaction buttons
    document.querySelectorAll('.reaction-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const emoji = btn.dataset.emoji;
        spawnFloatingEmoji(emoji);
        sound.playTick();
        if (mp.active) {
          sendMultiplayerMessage({ type: 'REACTION', emoji: emoji });
        }
      });
    });

    // Blind match modal triggers & votes
    function openBlindMatchModal() {
      const modal = document.getElementById('modal-blind-match');
      if (modal) {
        modal.classList.add('open');
        document.getElementById('blind-match-prompt').style.display = 'block';
        document.getElementById('blind-match-waiting').style.display = 'none';
        document.getElementById('blind-match-success').style.display = 'none';
        document.getElementById('blind-match-failed').style.display = 'none';
      }
    }

    const btnCloseBlind = document.getElementById('btn-close-blind-match');
    if (btnCloseBlind) {
      btnCloseBlind.addEventListener('click', () => {
        document.getElementById('modal-blind-match').classList.remove('open');
      });
    }

    const btnBlindDismiss = document.getElementById('btn-blind-dismiss');
    if (btnBlindDismiss) {
      btnBlindDismiss.addEventListener('click', () => {
        document.getElementById('modal-blind-match').classList.remove('open');
      });
    }

    const btnRemoteVoteTrigger = document.getElementById('btn-remote-trigger-vote');
    if (btnRemoteVoteTrigger) {
      btnRemoteVoteTrigger.addEventListener('click', () => {
        openBlindMatchModal();
      });
    }

    function castBlindVote(choice) {
      if (mp.role === 'host') state.voteP1 = choice;
      else state.voteP2 = choice;

      document.getElementById('blind-match-prompt').style.display = 'none';
      document.getElementById('blind-match-waiting').style.display = 'block';

      if (mp.active) {
        sendMultiplayerMessage({ type: 'VOTE', vote: choice });
      }
      checkBlindMatchOutcome();
    }

    function checkBlindMatchOutcome() {
      if (state.voteP1 !== null && state.voteP2 !== null) {
        const waitBox = document.getElementById('blind-match-waiting');
        if (waitBox) waitBox.style.display = 'none';

        if (state.voteP1 === true && state.voteP2 === true) {
          const succBox = document.getElementById('blind-match-success');
          if (succBox) succBox.style.display = 'block';
          sound.playSuccess();
          sound.vibrate([100, 50, 100, 50, 200]);
          triggerConfetti();
          if (mp.active && mp.role === 'host') {
            sendMultiplayerMessage({ type: 'BLIND_MATCH_SUCCESS' });
          }
        } else {
          const failBox = document.getElementById('blind-match-failed');
          if (failBox) failBox.style.display = 'block';
          sound.playTick();
        }
      }
    }

    const btnVoteYes = document.getElementById('btn-blind-vote-yes');
    if (btnVoteYes) btnVoteYes.addEventListener('click', () => castBlindVote(true));

    const btnVoteNo = document.getElementById('btn-blind-vote-no');
    if (btnVoteNo) btnVoteNo.addEventListener('click', () => castBlindVote(false));

    const btnBlindCall = document.getElementById('btn-blind-open-call');
    if (btnBlindCall) {
      btnBlindCall.addEventListener('click', () => {
        window.open('https://wa.me/', '_blank');
      });
    }

    // Support URL ?sala=... on startup
    function checkUrlSalaParam() {
      const params = new URLSearchParams(window.location.search);
      const sala = params.get('sala');
      if (sala) {
        const roomCode = sala.trim().toUpperCase();
        mp.active = true;
        mp.role = 'guest';
        mp.room = roomCode;
        state.gameMode = 'async';

        showScreen('screen-lobby');
        document.getElementById('lobby-host-view').style.display = 'none';
        const guestView = document.getElementById('lobby-guest-view');
        if (guestView) guestView.style.display = 'block';
        const codeDisplay = document.getElementById('lobby-guest-code-display');
        if (codeDisplay) codeDisplay.innerText = roomCode;
        const inviter = document.getElementById('lobby-guest-inviter');
        if (inviter) inviter.innerText = state.p1 || 'Jugador 1';
        return true;
      }
      return false;
    }

    function checkUrlAsyncParams() {
      const tvParam = new URLSearchParams(window.location.search).get('tv');
      if (tvParam && tvParam.trim().length >= 3) {
        enterTvDisplayMode(tvParam.trim().toUpperCase());
        return true;
      }
      if (checkUrlSalaParam()) return true;
      if (typeof checkUrlRemoteToken === 'function' && checkUrlRemoteToken()) return true;
      const params = new URLSearchParams(window.location.search);
      const inviteToken = params.get('invite');
      const matchToken = params.get('match');

      if (matchToken) {
        const data = decodeUrlPayload(matchToken);
        if (data && data.p1 && data.p2) {
          state.p1 = cleanName(data.p1, 'Persona 1');
          state.p2 = cleanName(data.p2, 'Persona 2');
          state.bedSelectedIds[1] = new Set(data.s1 || []);
          state.bedSelectedIds[2] = new Set(data.s2 || []);
          state.bedLimitIds[1] = new Set(data.l1 || []);
          state.bedLimitIds[2] = new Set(data.l2 || []);
          state.bedCustomDislike[1] = data.d1 || '';
          state.bedCustomDislike[2] = data.d2 || '';
          state.gameMode = 'async';
          state.gameStarted = true;
          window.history.replaceState({}, document.title, window.location.pathname);
          showScreen('screen-bed-swipes');
          renderBedMenuResults();
          return true;
        }
      }

      if (inviteToken) {
        const data = decodeUrlPayload(inviteToken);
        if (data && data.p1) {
          state.p1 = cleanName(data.p1, 'Persona 1');
          state.p2 = cleanName(data.p2, 'Tú');
          state.bedSelectedIds[1] = new Set(data.s1 || []);
          state.bedSelectedIds[2] = new Set();
          state.bedLimitIds[1] = new Set(data.l1 || []);
          state.bedLimitIds[2] = new Set();
          state.bedCustomDislike[1] = data.d1 || '';
          state.bedCustomDislike[2] = '';
          state.gameMode = 'async_guest';
          state.gameStarted = true;
          window.history.replaceState({}, document.title, window.location.pathname);
          showScreen('screen-bed-swipes');
          hideAllBedSteps();
          document.getElementById('bed-intro-badge').innerText = `💌 INVITACIÓN SECRETA DE ${state.p1.toUpperCase()}`;
          document.getElementById('bed-intro-emoji').innerText = '🤫';
          document.getElementById('bed-intro-title').innerText = `Hola ${state.p2} 😈`;
          document.getElementById('bed-intro-desc').innerHTML = `<b>${escapeHtml(state.p1)}</b> ya eligió en secreto sus deseos contigo.<br><br>Elige los tuyos en 1 minuto. <b>Nadie verá lo que descartes:</b> al terminar se desbloqueará únicamente aquello en lo que <b>AMBOS coincidan</b>.`;
          document.getElementById('btn-start-bed-swipes').innerText = '🔥 ELEGIR MIS DESEOS Y VER MATCH ➔';
          document.getElementById('bed-step-intro').style.display = 'block';
          return true;
        }
      }
      return false;
    }

    
    const btnGoHome = document.getElementById("btn-go-home");
    if (btnGoHome) {
      btnGoHome.addEventListener("click", () => {
        if (!state.gameStarted || confirm("¿Volver al inicio para cambiar modo de juego?")) {
          resetGameSession();
        }
      });
    }
    const brandEl = document.querySelector(".brand");
    if (brandEl) {
      brandEl.style.cursor = "pointer";
      brandEl.addEventListener("click", () => {
        if (!state.gameStarted || confirm("¿Volver al inicio para cambiar modo de juego?")) {
          resetGameSession();
        }
      });
    }
  
    // Sound toggle
    document.getElementById('btn-toggle-sound').addEventListener('click', (e) => {
      sound.enabled = !sound.enabled;
      e.currentTarget.innerHTML = sound.enabled
        ? '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>'
        : '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
    });

    // Settings Modal
    document.getElementById('btn-open-settings').addEventListener('click', () => {
      renderCustomDaresList();
      updateModalModeCheckmarks();
      syncRoomLockUI();
      document.getElementById('modal-settings').classList.add('open');
    });

    // v84: stealth N4 controls removed (mutual consent only).
    function updateModalModeCheckmarks() {
      const mode = state.gameMode || 'bar';
      ['bar', 'room', 'async'].forEach(m => {
        const check = document.getElementById('modal-check-' + m);
        if (check) check.style.display = (m === mode) ? 'inline-block' : 'none';
      });
    }

    document.querySelectorAll('.modal-mode-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.mode;
        if (mode === 'room' && !isRoomModeUnlocked()) {
          sound.playBuzzer();
          sound.vibrate([30, 40, 30]);
          const lbl = document.getElementById('modal-room-label');
          if (lbl) { lbl.innerText = '🔒 Se desbloquea al pasar Nivel 4 en Modo Bar 🔥'; setTimeout(syncRoomLockUI, 2200); }
          return;
        }
        state.gameMode = mode;
        updateModalModeCheckmarks();
        sound.playTick();
        sound.vibrate(20);

        document.querySelectorAll('.mode-card-btn').forEach(c => {
          c.classList.toggle('selected', c.dataset.mode === mode);
        });

        const durGroup = document.getElementById('setup-duration-group');
        const btnText = document.getElementById('btn-start-game-text');
        const btnRoomWheel = document.getElementById('btn-start-room-wheel');
        if (mode === 'bar') {
          if (durGroup) durGroup.style.display = 'block';
          if (btnText) btnText.innerText = '🍸 EMPEZAR EN MODO BAR';
          if (btnRoomWheel) btnRoomWheel.style.display = 'none';
        } else if (mode === 'room') {
          if (durGroup) durGroup.style.display = 'none';
          if (btnText) btnText.innerText = '😈 IR DIRECTO AL ESCÁNER DE DESEOS';
          if (btnRoomWheel) btnRoomWheel.style.display = 'block';
        } else if (mode === 'async') {
          if (durGroup) durGroup.style.display = 'none';
          if (btnText) btnText.innerText = '📲 ELEGIR MIS DESEOS Y CREAR LINK';
          if (btnRoomWheel) btnRoomWheel.style.display = 'none';
        }

        // If in game and switched mode, go home to reflect
        if (state.gameStarted) {
          resetGameSession();
          document.getElementById('modal-settings').classList.remove('open');
        }
      });
    });


    document.getElementById('btn-close-settings').addEventListener('click', () => {
      state.p1 = cleanName(document.getElementById('modal-p1').value, state.p1);
      state.p2 = cleanName(document.getElementById('modal-p2').value, state.p2);
      document.getElementById('input-p1').value = state.p1;
      document.getElementById('input-p2').value = state.p2;
      drawWheel(state.currentAngle);
      document.getElementById('modal-settings').classList.remove('open');
      try { if (typeof updateTurnBannerUI === 'function') updateTurnBannerUI(); } catch (_) {}
      try { updateTrackerUI(); } catch (_) {}
      saveSession();
    });

    // Add custom dare
    document.getElementById('btn-add-custom-dare').addEventListener('click', () => {
      const text = document.getElementById('input-new-dare').value.trim();
      const phase = parseInt(document.getElementById('select-new-dare-phase').value, 10);
      if (!text) return;

      if (!state.customDares[phase]) state.customDares[phase] = [];
      state.customDares[phase].unshift(text);
      localStorage.setItem('ruleta_dares_v9', JSON.stringify(state.customDares));
      document.getElementById('input-new-dare').value = '';
      renderCustomDaresList();
      updateTrackerUI();
      sound.playSuccess();
    });

    // Reset dares
    document.getElementById('btn-reset-dares').addEventListener('click', () => {
      if (confirm('¿Restablecer todos los retos a los originales?')) {
        state.customDares = JSON.parse(JSON.stringify(DEFAULT_DARES));
        localStorage.removeItem('ruleta_dares_v9');
        state.usedDares.clear();
        state.usedAiDares.clear();
        renderCustomDaresList();
        updateTrackerUI();
        sound.playTick();
      }
    });

    // PWA Service Worker Registration & Auto-Update
    if ('serviceWorker' in navigator) {
      let swRegistration = null;
      let isRefreshing = false;

      // Auto-recarga automática cuando se activa una nueva versión
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!isRefreshing && (!mp || !mp.active)) {
          isRefreshing = true;
          saveSession();
          window.location.reload();
        }
      });

      window.addEventListener('load', async () => {
        try {
          swRegistration = await navigator.serviceWorker.register('./sw.js');
          // Forzar chequeo de actualización al arrancar
          if (swRegistration) {
            swRegistration.update().catch(() => {});
          }
        } catch (e) {}
      });

      // Chequeo automático cuando vuelves a abrir o desbloquear la app
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && swRegistration) {
          swRegistration.update().catch(() => {});
        }
      });

      // Botón manual de emergencia para forzar recarga en el celular
      const btnRestartGame = document.getElementById('btn-restart-game');
      if (btnRestartGame) {
        btnRestartGame.addEventListener('click', () => {
          if (confirm('¿Reiniciar la partida actual y empezar desde cero?')) {
            resetGameSession();
            document.getElementById('modal-settings').classList.remove('open');
          }
        });
      }

      document.getElementById('btn-force-update').addEventListener('click', async () => {
        try {
          if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map(k => caches.delete(k)));
          }
          if (swRegistration) {
            await swRegistration.unregister();
          }
        } catch (err) {}
        sessionStorage.clear();
        window.location.href = window.location.origin + window.location.pathname + '?v=' + Date.now();
      });
    }


    /* =========================================================
       v62 MODO TV EN VIVO (PHONE SENDER <-> SMART TV DISPLAY)
       ========================================================= */
    const tvCast = {
      enabled: false,
      isDisplay: false,
      room: '',
      client: null,
      connected: false,
      tvPeerSeen: false,
      hasSnapshot: false,
      helloTimer: null,
      lastDragSentAt: 0,
      displayWheelAngle: 0,
      displayOmega: 0,
      displayPhysPhase: 'idle',
      displayHighlightIdx: -1,
      displayRaf: null,
      displayLastTime: 0,
      displayTickAngle: 0,
      tvCountdownInterval: null
    };

    function getTvShareUrl(code) {
      return window.location.origin + window.location.pathname + '?tv=' + encodeURIComponent(code);
    }

    function sendTvMessage(payload) {
      if (!tvCast.client || !tvCast.connected || !tvCast.room) return;
      try {
        payload.senderIsTv = tvCast.isDisplay;
        const msg = { payloadString: JSON.stringify(payload) };
        msg.destinationName = 'rulet/tv_' + tvCast.room;
        tvCast.client.send(msg);
      } catch (_) {}
    }

    function connectTvBroker(code, isDisplay, onReady) {
      tvCast.room = String(code || '').trim().toUpperCase();
      tvCast.isDisplay = !!isDisplay;
      tvCast.enabled = true;
      tvCast.connected = false;
      try { if (tvCast.client && tvCast.client.isConnected()) tvCast.client.disconnect(); } catch (_) {}

      const clientId = (isDisplay ? 'tv_disp_' : 'tv_host_') + Math.random().toString(36).slice(2, 8);
      try {
        const client = createOfflineClient(clientId);
        tvCast.client = client;
        client.onConnectionLost = () => {
          tvCast.connected = false;
          updateTvHostModalUI();
          if (tvCast.enabled) {
            setTimeout(() => { if (tvCast.enabled) connectTvBroker(tvCast.room, tvCast.isDisplay); }, 2500);
          }
        };
        client.onMessageArrived = (msg) => {
          try {
            const d = JSON.parse(msg.payloadString);
            if (d.senderIsTv === tvCast.isDisplay) return;
            handleTvMessage(d);
          } catch (_) {}
        };
        client.connect({
          useSSL: true,
          keepAliveInterval: 30,
          cleanSession: true,
          onSuccess: () => {
            tvCast.connected = true;
            client.subscribe('rulet/tv_' + tvCast.room, {
              onSuccess: () => {
                updateTvHostModalUI();
                if (tvCast.isDisplay) {
                  tvCast.hasSnapshot = false;
                  sendTvMessage({ type: 'TV_HELLO' });
                  if (tvCast.helloTimer) clearInterval(tvCast.helloTimer);
                  let helloTries = 0;
                  tvCast.helloTimer = setInterval(() => {
                    if (!tvCast.isDisplay || tvCast.hasSnapshot || helloTries++ >= 12) {
                      clearInterval(tvCast.helloTimer);
                      tvCast.helloTimer = null;
                      return;
                    }
                    sendTvMessage({ type: 'TV_HELLO' });
                  }, 1500);
                } else {
                  broadcastTvSnapshot();
                }
                if (typeof onReady === 'function') onReady();
              }
            });
          },
          onFailure: () => {
            tvCast.connected = false;
            updateTvHostModalUI();
          }
        });
      } catch (err) {
        console.error('TV MQTT err:', err);
      }
    }

    function buildTvSnapshot() {
      const overlayOpen = document.getElementById('consent-overlay')?.classList.contains('open');
      const curScreen = state.currentScreen || 'screen-setup';
      const base = {
        type: 'TV_SNAPSHOT',
        p1: state.p1 || 'Jugador 1',
        p2: state.p2 || 'Jugador 2',
        spinner: state.currentSpinner || 1,
        phase: state.currentPhase || 1,
        angle: state.currentAngle || 0,
        highlightIdx: wheelPhysics.highlightIdx ?? -1,
        revealLabel: wheelPhysics.revealLabel || ''
      };

      if (overlayOpen) {
        return { ...base, view: 'secret', badge: '🤫 Voto Secreto', title: 'Chequeo de ritmo en el celular', desc: 'Están votando en privado. Solo se mostrará el resultado.' };
      }
      if (curScreen === 'screen-timer') {
        const elapsed = state.tvTimerStartedAt ? Math.floor((Date.now() - state.tvTimerStartedAt) / 1000) : 0;
        const rem = Math.max(0, (state.tvTimerSeconds || 30) - elapsed);
        return {
          ...base,
          view: 'card',
          badge: document.getElementById('timer-tag')?.innerText || 'Turno',
          title: document.getElementById('timer-title')?.innerText || '',
          desc: document.getElementById('timer-desc')?.innerText || '',
          countdown: rem
        };
      }
      if (curScreen === 'screen-defense') {
        const elapsed = state.tvTimerStartedAt ? Math.floor((Date.now() - state.tvTimerStartedAt) / 1000) : 0;
        const rem = Math.max(0, (state.tvTimerSeconds || 40) - elapsed);
        return {
          ...base,
          view: 'card',
          badge: '⚖️ Defensa · 40s',
          title: document.getElementById('defense-title')?.innerText || 'Argumenta tu respuesta',
          desc: document.getElementById('defense-desc')?.innerText || '',
          countdown: rem
        };
      }
      if (curScreen === 'screen-dare') {
        return {
          ...base,
          view: 'card',
          badge: document.getElementById('dare-phase-tag')?.innerText || 'Penitencia',
          title: 'Reto de Complicidad',
          desc: document.getElementById('dare-text')?.innerText || ''
        };
      }
      if (curScreen === 'screen-private-alert') {
        const voteWin = document.getElementById('vote-match-success')?.style.display !== 'none';
        if (voteWin) {
          return { ...base, view: 'blind_match', badge: '🔥 ¡ES UN MATCH! 🔥', title: '¡Coincidieron los dos!', desc: 'Siguen jugando en un lugar más cómodo.' };
        }
        return { ...base, view: 'secret', badge: '🔒 Voto a Ciegas', title: 'Votando en secreto en el celular', desc: 'Solo se revelará en la TV si los dos dicen que sí 🔥' };
      }
      if (curScreen === 'screen-bed-swipes') {
        const poseResVis = document.getElementById('bed-step-pose-result')?.style.display !== 'none';
        const menuResVis = document.getElementById('bed-step-results')?.style.display !== 'none';
        if (poseResVis && state.tvLastMatchedPose) {
          return {
            ...base,
            view: 'pose_match',
            badge: '🔥 ¡MATCH DIRECTO DE POSE! 🔥',
            poseId: state.tvLastMatchedPose.id,
            title: state.tvLastMatchedPose.name,
            desc: '¡Los dos escogieron exactamente esta pose en secreto! 😈🔥'
          };
        }
        if (menuResVis) {
          const cnt = document.querySelectorAll('#bed-matches-list .match-result-item, #bed-matches-list > div').length;
          return { ...base, view: 'blind_match', badge: '🔥 MENÚ DE COINCIDENCIAS', title: cnt > 0 ? '¡' + cnt + ' Matches Confirmados!' : 'Menú Final Listo', desc: 'Revisa los detalles completos en el celular.' };
        }
        return { ...base, view: 'secret', badge: '🤫 Selección Secreta', title: 'Eligiendo en el celular...', desc: 'Tus swipes y poses siguen ocultos aquí. Solo saldrá si hay Match 🔥' };
      }
      // Setup or Wheel
      const curName = base.spinner === 1 ? base.p1 : base.p2;
      if (base.revealLabel) {
        return { ...base, view: 'wheel', badge: '🎯 Resultado', title: '¡Salió: ' + base.revealLabel + '!', desc: 'Preparando la prueba para ' + curName + '...' };
      }
      return { ...base, view: 'wheel', badge: '🎲 Turno de ' + curName, title: 'Gira o frena desde el celular', desc: 'Desliza la ruleta en tu teléfono. Todos los secretos quedan protegidos.' };
    }

    function broadcastTvSnapshot() {
      if (!tvCast.enabled || tvCast.isDisplay) return;
      sendTvMessage(buildTvSnapshot());
    }

    function broadcastTvPhysics(action, payload) {
      if (!tvCast.enabled || tvCast.isDisplay) return;
      sendTvMessage({
        type: 'TV_PHYSICS',
        action,
        angle: payload.angle ?? state.currentAngle ?? 0,
        omega: payload.omega ?? 0,
        highlightIdx: payload.highlightIdx ?? -1,
        revealLabel: payload.revealLabel || '',
        phase: state.currentPhase || 1,
        spinner: state.currentSpinner || 1,
        p1: state.p1 || 'Jugador 1',
        p2: state.p2 || 'Jugador 2'
      });
    }

    function broadcastTvDragThrottled(angle) {
      if (!tvCast.enabled || tvCast.isDisplay) return;
      const now = performance.now();
      if (now - tvCast.lastDragSentAt < 55) return;
      tvCast.lastDragSentAt = now;
      broadcastTvPhysics('drag', { angle });
    }

    function updateTvHostModalUI() {
      const codeEl = document.getElementById('tv-host-code');
      const statusEl = document.getElementById('tv-host-status');
      const urlEl = document.getElementById('tv-host-url');
      const castBtn = document.getElementById('btn-tv-cast');
      if (codeEl) codeEl.innerText = tvCast.room || '----';
      if (urlEl && tvCast.room) urlEl.innerText = getTvShareUrl(tvCast.room);
      if (castBtn) castBtn.classList.toggle('tv-live', tvCast.enabled && tvCast.tvPeerSeen);
      if (statusEl) {
        statusEl.classList.toggle('connected', tvCast.enabled && tvCast.tvPeerSeen);
        if (!tvCast.enabled) statusEl.innerText = '⚪ Modo TV apagado';
        else if (tvCast.tvPeerSeen) statusEl.innerText = '🟢 TV conectada y sincronizada en vivo';
        else if (tvCast.connected) statusEl.innerText = '🟡 Listo · Esperando que la TV entre...';
        else statusEl.innerText = '🟠 Conectando sala TV...';
      }
    }

    function handleTvMessage(data) {
      if (!tvCast.isDisplay) {
        if (data.type === 'TV_HELLO') {
          tvCast.tvPeerSeen = true;
          updateTvHostModalUI();
          broadcastTvSnapshot();
          sound.playSuccess();
        }
        return;
      }
      if (data.type === 'TV_SNAPSHOT') renderTvDisplaySnapshot(data);
      else if (data.type === 'TV_PHYSICS') applyTvDisplayPhysics(data);
    }

    function drawTvWheel(angle, highlightIdx = -1) {
      const c = document.getElementById('tv-wheel-canvas');
      if (!c) return;
      drawWheelOn(c.getContext('2d'), c, angle, highlightIdx);
    }

    function ensureTvPhysicsLoop() {
      if (tvCast.displayRaf) return;
      tvCast.displayLastTime = performance.now();
      tvCast.displayTickAngle = tvCast.displayWheelAngle;

      const step = (now) => {
        if (!tvCast.isDisplay) { tvCast.displayRaf = null; return; }
        const dt = Math.min(0.05, Math.max(0.001, (now - tvCast.displayLastTime) / 1000));
        tvCast.displayLastTime = now;

        if (Math.abs(tvCast.displayOmega) > PHYS_STOP_OMEGA) {
          const k = tvCast.displayPhysPhase === 'braked' ? PHYS_K_BRAKE : PHYS_K_NATURAL;
          tvCast.displayOmega *= Math.exp(-k * dt);
          if (tvCast.displayPhysPhase !== 'braked' && Math.abs(tvCast.displayOmega) < 3.0) {
            const sign = tvCast.displayOmega >= 0 ? 1 : -1;
            tvCast.displayOmega = sign * Math.max(0, Math.abs(tvCast.displayOmega) - PHYS_FLOOR_DRAG * dt);
          }
          tvCast.displayWheelAngle += tvCast.displayOmega * dt;
          drawTvWheel(tvCast.displayWheelAngle, -1);

          const arc = (2 * Math.PI) / getSlices().length;
          if (Math.abs(tvCast.displayWheelAngle - tvCast.displayTickAngle) >= arc) {
            sound.playTick();
            tvCast.displayTickAngle = tvCast.displayWheelAngle;
          }
          tvCast.displayRaf = requestAnimationFrame(step);
        } else {
          tvCast.displayOmega = 0;
          tvCast.displayRaf = null;
        }
      };
      tvCast.displayRaf = requestAnimationFrame(step);
    }

    function applyTvDisplayPhysics(data) {
      state.currentPhase = data.phase || state.currentPhase;
      state.p1 = cleanName(data.p1, state.p1);
      state.p2 = cleanName(data.p2, state.p2);
      state.currentSpinner = data.spinner || state.currentSpinner;
      tvCast.displayWheelAngle = typeof data.angle === 'number' ? data.angle : tvCast.displayWheelAngle;

      if (data.action === 'drag') {
        tvCast.displayOmega = 0;
        tvCast.displayPhysPhase = 'idle';
        drawTvWheel(tvCast.displayWheelAngle, -1);
      } else if (data.action === 'impulse') {
        tvCast.displayOmega = data.omega || 12;
        tvCast.displayPhysPhase = 'spinning';
        ensureTvPhysicsLoop();
      } else if (data.action === 'brake') {
        tvCast.displayOmega = data.omega || tvCast.displayOmega;
        tvCast.displayPhysPhase = 'braked';
        ensureTvPhysicsLoop();
      } else if (data.action === 'land') {
        tvCast.displayOmega = 0;
        tvCast.displayPhysPhase = 'revealing';
        if (tvCast.displayRaf) { cancelAnimationFrame(tvCast.displayRaf); tvCast.displayRaf = null; }
        drawTvWheel(tvCast.displayWheelAngle, data.highlightIdx ?? -1);
        renderTvDisplaySnapshot({
          ...data,
          view: 'wheel',
          badge: '🎯 Resultado',
          title: '¡Salió: ' + (data.revealLabel || '...') + '!',
          desc: 'Abriendo la prueba...'
        });
      }
    }

    function startTvCountdownVisual(seconds) {
      if (tvCast.tvCountdownInterval) clearInterval(tvCast.tvCountdownInterval);
      const vis = document.getElementById('tv-card-visual');
      if (!vis) return;
      let rem = Math.max(0, Math.round(seconds));
      vis.style.display = 'flex';
      vis.innerHTML = '<div class="tv-timer-pill" id="tv-live-clock">' + rem + 's</div>';
      tvCast.tvCountdownInterval = setInterval(() => {
        rem = Math.max(0, rem - 1);
        const clk = document.getElementById('tv-live-clock');
        if (clk) clk.innerText = rem + 's';
        if (rem <= 0) { clearInterval(tvCast.tvCountdownInterval); tvCast.tvCountdownInterval = null; }
      }, 1000);
    }

    function renderTvDisplaySnapshot(data) {
      if (data && data.type === 'TV_SNAPSHOT') {
        tvCast.hasSnapshot = true;
        if (tvCast.helloTimer) { clearInterval(tvCast.helloTimer); tvCast.helloTimer = null; }
      }
      state.p1 = cleanName(data.p1, state.p1);
      state.p2 = cleanName(data.p2, state.p2);
      state.currentPhase = data.phase || state.currentPhase;
      state.currentSpinner = data.spinner || state.currentSpinner;

      const el = id => document.getElementById(id);
      if (el('tv-room-chip')) el('tv-room-chip').innerText = '📺 SALA ' + (tvCast.room || '----');
      const lvlName = (typeof LEVEL_LABELS !== 'undefined' && LEVEL_LABELS[state.currentPhase]) ? LEVEL_LABELS[state.currentPhase] : ('Nivel ' + state.currentPhase);
      if (el('tv-level-chip')) el('tv-level-chip').innerText = lvlName;
      if (el('tv-p1-pill')) { el('tv-p1-pill').innerText = state.p1; el('tv-p1-pill').classList.toggle('active', state.currentSpinner === 1); }
      if (el('tv-p2-pill')) { el('tv-p2-pill').innerText = state.p2; el('tv-p2-pill').classList.toggle('active', state.currentSpinner === 2); }

      if (el('tv-card-badge')) el('tv-card-badge').innerText = data.badge || '📺 RULÉT';
      if (el('tv-card-title')) el('tv-card-title').innerText = data.title || '';
      if (el('tv-card-desc')) el('tv-card-desc').innerText = data.desc || '';

      if (tvCast.tvCountdownInterval) { clearInterval(tvCast.tvCountdownInterval); tvCast.tvCountdownInterval = null; }
      const vis = el('tv-card-visual');
      if (vis) {
        if (data.view === 'pose_match' && data.poseId && typeof getPoseSvgMarkup === 'function') {
          vis.style.display = 'flex';
          vis.innerHTML = '<div style="width:240px;height:160px;display:flex;align-items:center;justify-content:center;">' + getPoseSvgMarkup(data.poseId, 'tv') + '</div>';
          triggerConfetti();
          sound.playSuccess();
        } else if (data.view === 'blind_match') {
          vis.style.display = 'flex';
          vis.innerHTML = '<div style="font-size:52px;">🔥🥂🔥</div>';
          triggerConfetti();
          sound.playSuccess();
        } else if (data.view === 'secret') {
          vis.style.display = 'flex';
          vis.innerHTML = '<div style="font-size:48px;">🤫</div>';
        } else if (typeof data.countdown === 'number' && data.countdown > 0) {
          startTvCountdownVisual(data.countdown);
        } else {
          vis.style.display = 'none';
          vis.innerHTML = '';
        }
      }

      if (typeof data.angle === 'number' && !tvCast.displayRaf) {
        tvCast.displayWheelAngle = data.angle;
        drawTvWheel(data.angle, data.highlightIdx ?? -1);
      } else if (!tvCast.displayRaf) {
        drawTvWheel(tvCast.displayWheelAngle || 0, data.highlightIdx ?? -1);
      }
    }

    function enterTvDisplayMode(roomCode) {
      tvCast.isDisplay = true;
      tvCast.room = String(roomCode || '').trim().toUpperCase();
      document.body.classList.add('is-tv-display');
      document.body.classList.remove('is-setup', 'is-wheel');
      showScreen('screen-tv-display');
      document.body.classList.add('is-tv-display');
      renderTvDisplaySnapshot({
        view: 'wheel',
        badge: '📺 Pantalla TV Lista',
        title: 'Esperando jugada del celular...',
        desc: 'Sala ' + tvCast.room + ' conectada. Gira desde el teléfono cuando quieras.',
        p1: state.p1,
        p2: state.p2,
        spinner: state.currentSpinner,
        phase: state.currentPhase
      });
      drawTvWheel(0, -1);
      connectTvBroker(tvCast.room, true);
    }

    (function initTvControls() {
      const btnCast = document.getElementById('btn-tv-cast');
      const modalHost = document.getElementById('modal-tv-host');
      const modalJoin = document.getElementById('modal-tv-join');

      if (btnCast && modalHost) {
        btnCast.addEventListener('click', () => {
          sound.init();
          sound.playTick();
          if (!tvCast.room) tvCast.room = generateRoomCode();
          if (!tvCast.enabled) connectTvBroker(tvCast.room, false);
          updateTvHostModalUI();
          modalHost.classList.add('open');
        });
      }
      document.getElementById('btn-close-tv-host')?.addEventListener('click', () => modalHost?.classList.remove('open'));
      document.getElementById('btn-tv-copy-url')?.addEventListener('click', async () => {
        if (!tvCast.room) return;
        const url = getTvShareUrl(tvCast.room);
        try { await navigator.clipboard.writeText(url); } catch (_) {}
        const b = document.getElementById('btn-tv-copy-url');
        if (b) { b.innerText = '✅ ¡Enlace copiado!'; setTimeout(() => { b.innerText = '📋 Copiar enlace para TV'; }, 1800); }
      });
      document.getElementById('btn-tv-share-wa')?.addEventListener('click', () => {
        if (!tvCast.room) return;
        const msg = '📺 Abre RULÉT en la TV aquí: ' + getTvShareUrl(tvCast.room) + ' (Código: ' + tvCast.room + ')';
        window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank');
      });
      document.getElementById('btn-tv-disconnect')?.addEventListener('click', () => {
        tvCast.enabled = false;
        tvCast.connected = false;
        tvCast.tvPeerSeen = false;
        try { if (tvCast.client && tvCast.client.isConnected()) tvCast.client.disconnect(); } catch (_) {}
        updateTvHostModalUI();
        modalHost?.classList.remove('open');
      });

      document.getElementById('btn-open-tv-join')?.addEventListener('click', () => {
        sound.playTick();
        modalJoin?.classList.add('open');
        document.getElementById('input-tv-join-code')?.focus();
      });
      document.getElementById('btn-close-tv-join')?.addEventListener('click', () => modalJoin?.classList.remove('open'));
      document.getElementById('btn-tv-join-connect')?.addEventListener('click', () => {
        const val = (document.getElementById('input-tv-join-code')?.value || '').trim().toUpperCase();
        if (val.length < 3) return;
        modalJoin?.classList.remove('open');
        enterTvDisplayMode(val);
      });
    })();

    // Initial startup: restore session if active, otherwise draw fresh
    updateProgressionPace();
    const handledByUrl = checkUrlAsyncParams();
    if (!handledByUrl) {
      const wasRestored = restoreSession();
      if (!wasRestored) {
        drawWheel(state.currentAngle);
        showScreen('screen-setup');
      }
    }

    (function initHowToModal() {
      const modal = document.getElementById('modal-howto');
      const btnHelp = document.getElementById('btn-how-to-play');
      const btnClose = document.getElementById('btn-close-howto');
      const btnGo = document.getElementById('btn-howto-go');
      const openHowTo = () => {
        if (!modal) return;
        sound.playTick();
        modal.classList.add('open');
      };
      const closeHowTo = () => {
        if (!modal) return;
        sound.playTick();
        try { localStorage.setItem('rulet_howto_seen_v1', '1'); } catch (_) {}
        modal.classList.remove('open');
      };
      btnHelp?.addEventListener('click', openHowTo);
      btnClose?.addEventListener('click', closeHowTo);
      btnGo?.addEventListener('click', closeHowTo);
      modal?.addEventListener('click', (e) => { if (e.target === modal) closeHowTo(); });
      try {
        const seen = localStorage.getItem('rulet_howto_seen_v1');
        const ageOk = localStorage.getItem('rulet_age_verified_v1');
        const tvParam = new URLSearchParams(window.location.search).get('tv');
        if (ageOk && !seen && !tvParam && state.currentScreen === 'screen-setup') {
          setTimeout(() => { if (state.currentScreen === 'screen-setup' && !localStorage.getItem('rulet_howto_seen_v1')) modal?.classList.add('open'); }, 1650);
        }
      } catch (_) {}
    })();

    (function initAgeGate() {
      const gate = document.getElementById('modal-age-gate');
      if (!gate) return;
      const tvParam = new URLSearchParams(window.location.search).get('tv');
      if (tvParam) return;
      let verified = false;
      try { verified = localStorage.getItem('rulet_age_verified_v1') === '1'; } catch (_) {}
      if (!verified) {
        setTimeout(() => {
          try { if (localStorage.getItem('rulet_age_verified_v1') === '1') return; } catch (_) {}
          gate.classList.add('open');
        }, 1220);
      }
      document.getElementById('btn-age-accept')?.addEventListener('click', () => {
        try { localStorage.setItem('rulet_age_verified_v1', '1'); } catch (_) {}
        gate.classList.remove('open');
        sound.init();
        sound.playSuccess();
        try {
          if (!localStorage.getItem('rulet_howto_seen_v1') && state.currentScreen === 'screen-setup') {
            setTimeout(() => { document.getElementById('modal-howto')?.classList.add('open'); }, 350);
          }
        } catch (_) {}
      });
      document.getElementById('btn-age-exit')?.addEventListener('click', () => {
        const actions = document.getElementById('age-gate-actions');
        const blocked = document.getElementById('age-gate-blocked');
        if (actions) actions.style.display = 'none';
        if (blocked) blocked.style.display = 'block';
      });
      document.getElementById('btn-age-back')?.addEventListener('click', () => {
        const actions = document.getElementById('age-gate-actions');
        const blocked = document.getElementById('age-gate-blocked');
        if (actions) actions.style.display = 'flex';
        if (blocked) blocked.style.display = 'none';
      });
    })();

  
    syncRoomLockUI();



    // v84 UX helpers: popstate, Sin Alcohol, Solo Demo (3 giros), Interlude 15m
    const _origShowScreen = showScreen;
    showScreen = function(id) {
      const prev = state.currentScreen;
      _origShowScreen(id);
      if (prev && prev !== id && state.gameStarted) {
        try { window.history.pushState({ screen: id }, ''); } catch (_) {}
      }
    };
    window.addEventListener('popstate', () => {
      const openModal = document.querySelector('.modal-backdrop.open:not(#modal-age-gate), .modal-overlay.open, .modal.open');
      if (openModal) { openModal.classList.remove('open'); return; }
      if (state.gameStarted && state.currentScreen !== 'screen-wheel' && state.currentScreen !== 'screen-setup') {
        _origShowScreen('screen-wheel');
      }
    });
    function syncNoAlcoholUI() {
      document.querySelectorAll('.no-alcohol-toggle').forEach(btn => {
        btn.classList.toggle('active', !!state.noAlcohol);
        btn.setAttribute('aria-pressed', state.noAlcohol ? 'true' : 'false');
        btn.innerText = state.noAlcohol ? '🥤 Sin Alcohol: ACTIVADO' : '🥂 Modo Sin Alcohol';
      });
    }
    document.querySelectorAll('.no-alcohol-toggle').forEach(btn => {
      btn.addEventListener('click', () => {
        state.noAlcohol = !state.noAlcohol;
        syncNoAlcoholUI();
        sound.playTick();
      });
    });
    const btnSoloDemo = document.getElementById('btn-solo-demo');
    if (btnSoloDemo) {
      btnSoloDemo.addEventListener('click', () => {
        resetBedMatchProgress();
        sound.init();
        sound.playSuccess();
        state.demoMode = true;
        state.demoSpinsLeft = 3;
        state.p1 = 'Tú';
        state.p2 = 'Tu Cita';
        state.currentPhase = 1;
        state.isLevelLocked = false;
        state.currentSpinner = 1;
        state.gameMode = 'bar';
        state.gameStarted = true;
        const tb = document.getElementById('tracker-bar');
        if (tb) tb.style.display = 'flex';
        updateTrackerUI();
        drawWheel(state.currentAngle || 0);
        showScreen('screen-wheel');
      });
    }
    function showDemoCompleteModal() {
      const m = document.getElementById('modal-demo-complete');
      if (m) { m.classList.add('open'); return; }
      resetGameSession();
    }
    function showExprInterludePrompt() {
      const m = document.getElementById('modal-expr-interlude');
      if (m) m.classList.add('open');
    }
    document.getElementById('btn-demo-go-setup')?.addEventListener('click', () => {
      document.getElementById('modal-demo-complete')?.classList.remove('open');
      resetGameSession();
    });
    document.getElementById('btn-expr-continue')?.addEventListener('click', () => {
      document.getElementById('modal-expr-interlude')?.classList.remove('open');
    });
    document.getElementById('btn-expr-finish')?.addEventListener('click', () => {
      document.getElementById('modal-expr-interlude')?.classList.remove('open');
      resetGameSession();
    });

    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__rulet_installPrompt = e; });
    (function setupSaveForDateBtn() {
      const btn = document.getElementById('btn-save-for-date');
      if (!btn || btn.dataset.wired) return;
      btn.dataset.wired = '1';
      btn.addEventListener('click', async () => {
        const cleanUrl = window.location.origin + window.location.pathname;
        const msg = `🔥 RULÉT · Guárdalo para nuestra próxima cita: ${cleanUrl}`;
        if (!btn.dataset.origText) btn.dataset.origText = btn.innerText;
        const orig = btn.dataset.origText;
        const flash = (txt) => {
          btn.innerText = txt;
          clearTimeout(btn._flashT);
          btn._flashT = setTimeout(() => { btn.innerText = orig; }, 2400);
        };
        if (window.__rulet_installPrompt) {
          try { window.__rulet_installPrompt.prompt(); window.__rulet_installPrompt = null; flash('✅ Instalando app'); return; } catch (_) {}
        }
        try { if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(cleanUrl); } catch (_) {}
        if (navigator.share) {
          try {
            await navigator.share({ title: 'RULÉT · El Juego de la Cita', text: 'Guárdalo para nuestra próxima cita 🔥', url: cleanUrl });
            flash('✅ ¡Listo! Guardado para tu cita');
            return;
          } catch (err) {
            if (err && err.name === 'AbortError') { btn.innerText = orig; return; }
          }
        }
        const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
        flash(isIOS ? '✅ Link copiado · Compartir → Agregar a inicio' : '✅ Link copiado al portapapeles');
        void msg;
      });
    })();
