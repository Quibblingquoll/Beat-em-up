// Neon Brawler — Double Dragon–style starter (Phaser 3)
// Features: side-scroll lanes, run/jump, punch/kick, enemy AI, lifebar, parallax neon city.

const WIDTH = 960, HEIGHT = 540;
const FW = 64, FH = 96; // frame size for placeholder sheets

class Play extends Phaser.Scene {
  constructor(){ super('Play'); }
  preload(){
    this.load.image('sky','assets/images/sky.png');
    this.load.image('skyline','assets/images/skyline.png');
    this.load.image('street','assets/images/street.png');
    this.load.spritesheet('hero','assets/images/hero_sheet.png', { frameWidth: FW, frameHeight: FH });
    this.load.spritesheet('enemy','assets/images/enemy_sheet.png', { frameWidth: FW, frameHeight: FH });
    this.load.audio('punch','assets/audio/punch.wav');
    this.load.audio('kick','assets/audio/kick.wav');
    this.load.audio('hit','assets/audio/hit.wav');
  }
  create(){
    // Parallax layers
    this.add.image(0,0,'sky').setOrigin(0).setScrollFactor(0);
    this.add.image(0,0,'skyline').setOrigin(0).setScrollFactor(0.2);
    this.add.image(0,0,'street').setOrigin(0).setScrollFactor(1);

    // World bounds (scrolling street)
    this.physics.world.setBounds(0,0, 3000, HEIGHT);
    this.cameras.main.setBounds(0,0, 3000, HEIGHT);

    // Lanes: y between 360..420 to fake depth
    this.laneTop = 360; this.laneBottom = 420;

    // Player
    this.hero = this.physics.add.sprite(200, this.laneBottom, 'hero', 0).setCollideWorldBounds(true);
    this.hero.setDepth(10);
    this.hero.hp = 100;
    this.hero.body.setSize(28, 84).setOffset(18, 8);

    // Animations (based on sheet order built in the ZIP)
    this.anims.create({ key:'idle',  frames: [{key:'hero', frame:0}], frameRate:1, repeat:-1 });
    this.anims.create({ key:'walk',  frames: [{key:'hero',frame:1},{key:'hero',frame:2},{key:'hero',frame:3},{key:'hero',frame:4},{key:'hero',frame:5},{key:'hero',frame:6}], frameRate:10, repeat:-1 });
    this.anims.create({ key:'punch', frames: [{key:'hero',frame:7},{key:'hero',frame:8}], frameRate:14, repeat:0 });
    this.anims.create({ key:'kick',  frames: [{key:'hero',frame:9},{key:'hero',frame:10}], frameRate:12, repeat:0 });
    this.anims.create({ key:'jump',  frames: [{key:'hero',frame:11}], frameRate:1, repeat:0 });
    this.anims.create({ key:'hit',   frames: [{key:'hero',frame:12}], frameRate:1, repeat:0 });

    // Enemy
    this.bad = this.physics.add.sprite(900, this.laneBottom, 'enemy', 0).setCollideWorldBounds(true);
    this.bad.body.setSize(28, 84).setOffset(18,8);
    this.bad.hp = 40;
    this.anims.create({ key:'e_idle', frames:[{key:'enemy', frame:0}], frameRate:1, repeat:-1 });
    this.anims.create({ key:'e_walk', frames:[{key:'enemy',frame:1},{key:'enemy',frame:2},{key:'enemy',frame:3},{key:'enemy',frame:4},{key:'enemy',frame:5},{key:'enemy',frame:6}], frameRate:8, repeat:-1 });
    this.anims.create({ key:'e_punch',frames:[{key:'enemy',frame:7},{key:'enemy',frame:8}], frameRate:10, repeat:0 });
    this.anims.create({ key:'e_hit',  frames:[{key:'enemy',frame:9}], frameRate:1, repeat:0 });

    // HUD
    window.__HUD__?.setHP(this.hero.hp/100);
    window.__HUD__?.setScore(0);
    this.score = 0;

    // Input
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('A,D,W,S,J,K,SPACE');

    // Collisions (overlap hitboxes)
    this.heroAtk = this.add.zone(0,0, 40,40);
    this.physics.world.enable(this.heroAtk);
    this.heroAtk.body.setAllowGravity(false);
    this.heroAtk.active = false;

    this.physics.add.overlap(this.heroAtk, this.bad, () => {
      if (!this.heroAtk.active) return;
      this.bad.hp -= this.heroAtk.damage || 5;
      this.sound.play('hit');
      this.bad.anims.play('e_hit', true);
      if (this.bad.hp <= 0) {
        this.score += 100; window.__HUD__?.setScore(this.score);
        this.bad.disableBody(true,true);
      }
    });

    // Camera follow
    this.cameras.main.startFollow(this.hero, true, 0.08, 0.08, -200, 0);
  }
  update(_, dt){
    const speed = 180;
    const laneSpeed = 80;
    const onGround = true; // flat ground

    const left  = this.cursors.left.isDown || this.keys.A.isDown;
    const right = this.cursors.right.isDown || this.keys.D.isDown;
    const up    = this.cursors.up.isDown || this.keys.W.isDown;
    const down  = this.cursors.down.isDown || this.keys.S.isDown;
    const punch = Phaser.Input.Keyboard.JustDown(this.keys.J);
    const kick  = Phaser.Input.Keyboard.JustDown(this.keys.K);
    const jump  = Phaser.Input.Keyboard.JustDown(this.keys.SPACE);

    // Movement
    let vx = 0, vy = 0;
    if (left)  { vx = -speed; this.hero.setFlipX(true); }
    if (right) { vx =  speed; this.hero.setFlipX(false); }
    if (up)    vy = -laneSpeed;
    if (down)  vy =  laneSpeed;

    this.hero.x += vx * dt/1000;
    this.hero.y = Phaser.Math.Clamp(this.hero.y + vy * dt/1000, this.laneTop, this.laneBottom);

    // Anim priority: attack > jump > walk > idle
    if (punch){
      this.sound.play('punch'); this.hero.anims.play('punch', true);
      this.activateHitbox(14, 0.20);
    } else if (kick){
      this.sound.play('kick'); this.hero.anims.play('kick', true);
      this.activateHitbox(22, 0.24);
    } else if (jump){
      this.hero.anims.play('jump', true);
    } else if (vx !== 0 || vy !== 0){
      this.hero.anims.play('walk', true);
    } else {
      this.hero.anims.play('idle', true);
    }

    // Simple enemy AI: approach player, attack if close
    if (this.bad.active){
      const dx = this.hero.x - this.bad.x;
      const dir = Math.sign(dx);
      this.bad.setFlipX(dir<0);
      if (Math.abs(dx) > 80) this.bad.x += dir * 100 * dt/1000;
      else if (Math.random() < 0.01) this.bad.anims.play('e_punch', true);
      else this.bad.anims.play('e_walk', true);
    }
  }
  activateHitbox(range=14, time=0.2){
    const dir = this.hero.flipX ? -1 : 1;
    this.heroAtk.x = this.hero.x + dir * (20 + range);
    this.heroAtk.y = this.hero.y - 10;
    this.heroAtk.active = true;
    this.heroAtk.damage = Math.round(range/2);
    this.time.delayedCall(time*1000, ()=>{ this.heroAtk.active = false; });
  }
}

const config = {
  type: Phaser.CANVAS,
  width: WIDTH, height: HEIGHT,
  canvas: document.getElementById('game'),
  physics: { default: 'arcade', arcade: { gravity: { y: 0 }, debug: false } },
  scene: [Play],
};
new Phaser.Game(config);
