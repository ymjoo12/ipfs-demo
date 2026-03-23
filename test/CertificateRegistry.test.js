const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("CertificateRegistry", function () {
  let registry, owner, issuer, recipient, stranger;
  const fakeCid = "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi";

  beforeEach(async function () {
    [owner, issuer, recipient, stranger] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("CertificateRegistry");
    registry = await Factory.deploy();
  });

  it("owner is an issuer by default", async function () {
    expect(await registry.issuers(owner.address)).to.be.true;
  });

  it("issue and verify a certificate", async function () {
    const tx = await registry.issue(recipient.address, fakeCid);
    const receipt = await tx.wait();

    // Verify by ID
    const result = await registry.verify(1);
    expect(result.valid).to.be.true;
    expect(result.issuer).to.equal(owner.address);
    expect(result.recipient).to.equal(recipient.address);
    expect(result.ipfsCid).to.equal(fakeCid);

    // Verify by CID
    const byCid = await registry.verifyByCid(fakeCid);
    expect(byCid.valid).to.be.true;
    expect(byCid.id).to.equal(1);
  });

  it("rejects duplicate CID", async function () {
    await registry.issue(recipient.address, fakeCid);
    await expect(
      registry.issue(recipient.address, fakeCid)
    ).to.be.revertedWith("cid already registered");
  });

  it("only issuers can issue", async function () {
    await expect(
      registry.connect(stranger).issue(recipient.address, fakeCid)
    ).to.be.revertedWith("not issuer");
  });

  it("add and remove issuer", async function () {
    await registry.addIssuer(issuer.address);
    expect(await registry.issuers(issuer.address)).to.be.true;

    await registry.connect(issuer).issue(recipient.address, fakeCid);
    expect((await registry.verify(1)).valid).to.be.true;

    await registry.removeIssuer(issuer.address);
    expect(await registry.issuers(issuer.address)).to.be.false;
  });

  it("revoke a certificate", async function () {
    await registry.issue(recipient.address, fakeCid);
    await registry.revoke(1);
    const result = await registry.verify(1);
    expect(result.valid).to.be.false;
  });

  it("only original issuer can revoke", async function () {
    await registry.issue(recipient.address, fakeCid);
    await expect(
      registry.connect(stranger).revoke(1)
    ).to.be.revertedWith("not the issuer");
  });
});
