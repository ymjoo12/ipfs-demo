const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

// -------------------------------------------------------------------
// Usage (on local hardhat network):
//   RECIPIENT=0x... npx hardhat run scripts/issue.js
//
// To use real IPFS (Pinata), set PINATA_JWT env var.
// Without it, certificate JSON is saved locally and a fake CID is used.
// -------------------------------------------------------------------

async function uploadToIPFS(certData) {
  const jwt = process.env.PINATA_JWT;

  if (jwt) {
    // Real Pinata upload
    const { PinataSDK } = require("pinata-web3");
    const pinata = new PinataSDK({ pinataJwt: jwt });
    const result = await pinata.upload.json(certData);
    return result.IpfsHash;
  }

  // Local fallback: save JSON and generate a deterministic fake CID
  const outDir = path.join(__dirname, "..", "certificates");
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);

  const filename = `cert-${Date.now()}.json`;
  const filepath = path.join(outDir, filename);
  fs.writeFileSync(filepath, JSON.stringify(certData, null, 2));

  // Fake CID for local testing
  const crypto = require("crypto");
  const hash = crypto.createHash("sha256").update(JSON.stringify(certData)).digest("hex");
  const fakeCid = `bafylocal_${hash.slice(0, 40)}`;

  console.log(`[Local mode] Certificate saved to: ${filepath}`);
  console.log(`[Local mode] Fake CID: ${fakeCid}`);
  console.log(`[Tip] Set PINATA_JWT to upload to real IPFS`);
  return fakeCid;
}

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const recipientAddr = process.env.RECIPIENT || deployer.address;

  // Deploy fresh contract for demo (in production, use existing address)
  const Factory = await hre.ethers.getContractFactory("CertificateRegistry");
  const registry = await Factory.deploy();
  await registry.waitForDeployment();
  const contractAddr = await registry.getAddress();
  console.log(`Registry deployed at: ${contractAddr}\n`);

  // 1. Build certificate data
  const certData = {
    title: "Blockchain Development Certificate",
    recipient: recipientAddr,
    issuer: deployer.address,
    issuerName: "IPFS Research Institute",
    description: "Successfully completed the blockchain development course.",
    issuedAt: new Date().toISOString(),
  };
  console.log("Certificate data:", certData);

  // 2. Upload to IPFS (or local fallback)
  const cid = await uploadToIPFS(certData);
  console.log(`\nIPFS CID: ${cid}`);

  // 3. Register on-chain
  const tx = await registry.issue(recipientAddr, cid);
  const receipt = await tx.wait();
  const certId = await registry.nextId() - 1n;
  console.log(`\nOn-chain cert ID: ${certId}`);
  console.log(`Tx hash: ${receipt.hash}`);

  // 4. Verify immediately
  const result = await registry.verify(certId);
  console.log(`\n--- Verification ---`);
  console.log(`Valid:     ${result.valid}`);
  console.log(`Issuer:   ${result.issuer}`);
  console.log(`Recipient: ${result.recipient}`);
  console.log(`CID:      ${result.ipfsCid}`);
  console.log(`Issued:   ${new Date(Number(result.issuedAt) * 1000).toISOString()}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
