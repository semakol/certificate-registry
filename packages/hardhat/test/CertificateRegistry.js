import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();
const serial = "SE-2026-0143";
const course = "Основы технологии блокчейн";
const digest = ethers.sha256(ethers.toUtf8Bytes("sample pdf"));

async function deploy() {
  const [issuer, guest] = await ethers.getSigners();
  const registry = await ethers.deployContract("CertificateRegistry");
  await registry.waitForDeployment();
  return { issuer, guest, registry };
}

describe("CertificateRegistry", () => {
  it("uses the deployer as the issuer, reports missing numbers", async () => {
    const { issuer, registry } = await deploy();
    expect(await registry.issuer()).to.equal(issuer.address);
    expect((await registry.lookup(serial)).status).to.equal(0n);
  });

  it("stores the course and digest and lets a guest read them", async () => {
    const { registry, guest } = await deploy();
    await registry.issue(serial, course, digest);
    const record = await registry.connect(guest).lookup(serial);
    expect(record.course).to.equal(course);
    expect(record.digest).to.equal(digest);
    expect(record.status).to.equal(1n);
    expect(record.issuedAt).to.be.greaterThan(0n);
    expect(record.revokedAt).to.equal(0n);
  });

  it("emits CertificateChanged on issue and revocation", async () => {
    const { registry } = await deploy();
    await expect(registry.issue(serial, course, digest))
      .to.emit(registry, "CertificateChanged")
      .withArgs(serial, digest, 1);
    await expect(registry.revoke(serial)).to.emit(registry, "CertificateChanged").withArgs(serial, digest, 2);
  });

  it("blocks both writes for a guest", async () => {
    const { registry, guest } = await deploy();
    await expect(registry.connect(guest).issue(serial, course, digest)).to.be.revertedWith("Only issuer");
    await registry.issue(serial, course, digest);
    await expect(registry.connect(guest).revoke(serial)).to.be.revertedWith("Only issuer");
    expect((await registry.lookup(serial)).status).to.equal(1n);
  });

  it("prevents overwriting and reissuing a revoked number", async () => {
    const { registry } = await deploy();
    await registry.issue(serial, course, digest);
    await expect(registry.issue(serial, "Other", digest)).to.be.revertedWith("Serial already used");
    await registry.revoke(serial);
    await expect(registry.issue(serial, course, digest)).to.be.revertedWith("Serial already used");
  });

  it("preserves the original data and records the time of revocation", async () => {
    const { registry } = await deploy();
    await registry.issue(serial, course, digest);
    const original = await registry.lookup(serial);
    await registry.revoke(serial);
    const revoked = await registry.lookup(serial);
    expect(revoked.status).to.equal(2n);
    expect(revoked.issuedAt).to.equal(original.issuedAt);
    expect(revoked.revokedAt).to.be.at.least(original.issuedAt);
    expect(revoked.digest).to.equal(original.digest);
    expect(revoked.course).to.equal(original.course);
  });

  it("rejects missing and already revoked numbers", async () => {
    const { registry } = await deploy();
    await expect(registry.revoke(serial)).to.be.revertedWith("Certificate not active");
    await registry.issue(serial, course, digest);
    await registry.revoke(serial);
    await expect(registry.revoke(serial)).to.be.revertedWith("Certificate not active");
  });

  it("rejects malformed numbers and accepts boundary lengths", async () => {
    const { registry } = await deploy();
    for (const code of ["", "AB", "-AB", "AB-", "A--B", "a12", "A B", "A".repeat(33)]) {
      await expect(registry.issue(code, course, digest)).to.be.revertedWith("Invalid serial");
    }
    for (const code of ["A-1", "A".repeat(32)]) {
      await registry.issue(code, course, digest);
      expect((await registry.lookup(code)).status).to.equal(1n);
    }
  });

  it("rejects empty or oversized course names and an empty hash", async () => {
    const { registry } = await deploy();
    for (const title of ["", "   ", "А".repeat(81)]) {
      await expect(registry.issue(serial, title, digest)).to.be.revertedWith("Invalid course");
    }
    await expect(registry.issue(serial, course, ethers.ZeroHash)).to.be.revertedWith("Empty digest");
    await registry.issue(serial, "А".repeat(80), digest);
    expect((await registry.lookup(serial)).status).to.equal(1n);
  });
});
