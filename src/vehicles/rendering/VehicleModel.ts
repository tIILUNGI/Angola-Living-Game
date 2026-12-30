import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import type { VehicleConfig } from '../config/VehicleTypes';

export class VehicleModel {
  public readonly group = new Group();
  private readonly wheelFL: Group;
  private readonly wheelFR: Group;
  private readonly wheelBL: Mesh;
  private readonly wheelBR: Mesh;

  public constructor(config: VehicleConfig) {
    this.group.name = `vehicle-${config.id}`;
    const bodyMat = new MeshStandardMaterial({ color: config.color, roughness: 0.45, metalness: 0.25 });
    const glassMat = new MeshStandardMaterial({ color: 0x9fc5d8, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.55 });
    const dark = new MeshStandardMaterial({ color: 0x222222, roughness: 0.8, metalness: 0.1 });
    const lightMat = new MeshStandardMaterial({ color: 0xfff2b0, emissive: 0xffe07a, emissiveIntensity: 0.2, roughness: 0.4 });
    const tailMat = new MeshStandardMaterial({ color: 0xcc3333, emissive: 0x991111, emissiveIntensity: 0.15, roughness: 0.4 });

    const body = new Mesh(new BoxGeometry(config.width, config.height * 0.45, config.length), bodyMat);
    body.position.y = config.wheelRadius + config.height * 0.28;
    body.castShadow = true; body.receiveShadow = true;
    this.group.add(body);

    const cabin = new Mesh(new BoxGeometry(config.width * 0.82, config.height * 0.4, config.length * 0.45), glassMat);
    cabin.position.set(0, config.wheelRadius + config.height * 0.62, -config.length * 0.05);
    cabin.castShadow = true;
    this.group.add(cabin);

    const bumperF = new Mesh(new BoxGeometry(config.width * 1.02, config.height * 0.18, 0.18), dark);
    bumperF.position.set(0, config.wheelRadius + config.height * 0.18, config.length / 2 - 0.05);
    this.group.add(bumperF);
    const bumperR = bumperF.clone(); bumperR.position.z = -config.length / 2 + 0.05; this.group.add(bumperR);

    const hlL = new Mesh(new BoxGeometry(0.28, 0.12, 0.05), lightMat); hlL.position.set(-config.width*0.28, config.wheelRadius + config.height*0.32, config.length/2+0.01); this.group.add(hlL);
    const hlR = hlL.clone(); hlR.position.x = config.width*0.28; this.group.add(hlR);
    const tlL = new Mesh(new BoxGeometry(0.28, 0.12, 0.05), tailMat); tlL.position.set(-config.width*0.28, config.wheelRadius + config.height*0.32, -config.length/2-0.01); this.group.add(tlL);
    const tlR = tlL.clone(); tlR.position.x = config.width*0.28; this.group.add(tlR);

    const wheelGeo = new CylinderGeometry(config.wheelRadius, config.wheelRadius, 0.22, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const mkWheel = () => { const m = new Mesh(wheelGeo, dark); m.castShadow = true; m.receiveShadow = true; return m; };

    const frontZ = config.wheelBase / 2;
    const rearZ = -config.wheelBase / 2;
    const xOff = config.width / 2 + 0.03;

    this.wheelFL = new Group(); this.wheelFL.position.set(-xOff, config.wheelRadius, frontZ); this.wheelFL.add(mkWheel()); this.group.add(this.wheelFL);
    this.wheelFR = new Group(); this.wheelFR.position.set(xOff, config.wheelRadius, frontZ); this.wheelFR.add(mkWheel()); this.group.add(this.wheelFR);
    this.wheelBL = mkWheel(); this.wheelBL.position.set(-xOff, config.wheelRadius, rearZ); this.group.add(this.wheelBL);
    this.wheelBR = mkWheel(); this.wheelBR.position.set(xOff, config.wheelRadius, rearZ); this.group.add(this.wheelBR);
  }

  public setPose(x: number, y: number, z: number, yaw: number): void {
    this.group.position.set(x, y, z);
    this.group.rotation.y = yaw;
  }

  public animateWheels(speed: number, steerAngle: number, dt: number): void {
    const roll = (speed * dt) / 0.34;
    this.wheelBL.rotation.x += roll;
    this.wheelBR.rotation.x += roll;
    const fl = this.wheelFL.children[0]; const fr = this.wheelFR.children[0];
    if (fl) fl.rotation.x += roll;
    if (fr) fr.rotation.x += roll;
    this.wheelFL.rotation.y = steerAngle;
    this.wheelFR.rotation.y = steerAngle;
  }
}
