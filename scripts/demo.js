const hre = require("hardhat");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const CONTRACT = "0x5FbDB2315678afecb367f032d93F642f64180aa3";

async function main() {
  const [issuerSigner, recipientSigner] = await hre.ethers.getSigners();
  const registry = await hre.ethers.getContractAt("CertificateRegistry", CONTRACT);

  console.log("=".repeat(60));
  console.log("  IPFS Certificate Demo");
  console.log("=".repeat(60));

  // --- Step 1: Build certificate JSON ---
  console.log("\n[Step 1] Creating certificate data...\n");

  const certData = {
    title: "Blockchain Development Certificate",
    recipient: recipientSigner.address,
    recipientName: "Kim Yeongmin",
    issuer: issuerSigner.address,
    issuerName: "IPFS Research Institute",
    description: "Successfully completed the blockchain fundamentals course.",
    issuedAt: new Date().toISOString(),
  };
  console.log(JSON.stringify(certData, null, 2));

  // --- Step 2: Save locally (simulating IPFS upload) ---
  console.log("\n[Step 2] Uploading to IPFS (local simulation)...\n");

  const outDir = path.join(__dirname, "..", "certificates");
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);

  const hash = crypto.createHash("sha256").update(JSON.stringify(certData)).digest("hex");
  const fakeCid = `bafybeig${hash.slice(0, 50)}`;
  const filepath = path.join(outDir, `${fakeCid}.json`);
  fs.writeFileSync(filepath, JSON.stringify(certData, null, 2));

  console.log(`  CID:  ${fakeCid}`);
  console.log(`  File: ${filepath}`);

  // --- Step 3: Register on-chain ---
  console.log("\n[Step 3] Registering on-chain...\n");

  const tx = await registry.issue(recipientSigner.address, fakeCid);
  const receipt = await tx.wait();
  const certId = Number(await registry.nextId()) - 1;

  console.log(`  Cert ID:  ${certId}`);
  console.log(`  Tx Hash:  ${receipt.hash}`);
  console.log(`  Block:    ${receipt.blockNumber}`);
  console.log(`  Gas Used: ${receipt.gasUsed.toString()}`);

  // --- Step 4: Verify by ID ---
  console.log("\n[Step 4] Verifying by cert ID...\n");

  const byId = await registry.verify(certId);
  console.log(`  Valid:      ${byId.valid}`);
  console.log(`  Issuer:     ${byId.issuer}`);
  console.log(`  Recipient:  ${byId.recipient}`);
  console.log(`  CID:        ${byId.ipfsCid}`);
  console.log(`  Issued At:  ${new Date(Number(byId.issuedAt) * 1000).toISOString()}`);

  // --- Step 5: Verify by CID ---
  console.log("\n[Step 5] Verifying by CID...\n");

  const byCid = await registry.verifyByCid(fakeCid);
  console.log(`  Valid:      ${byCid.valid}`);
  console.log(`  Cert ID:    ${byCid.id.toString()}`);
  console.log(`  Issuer:     ${byCid.issuer}`);
  console.log(`  Recipient:  ${byCid.recipient}`);

  // --- Step 6: Revoke and re-verify ---
  console.log("\n[Step 6] Revoking certificate...\n");

  const revokeTx = await registry.revoke(certId);
  await revokeTx.wait();
  console.log(`  Revoked cert #${certId}`);

  const afterRevoke = await registry.verify(certId);
  console.log(`  Valid after revoke: ${afterRevoke.valid}`);

  // --- Step 7: Show certificate file ---
  console.log("\n[Step 7] Certificate file on disk (simulates IPFS content):\n");
  console.log(fs.readFileSync(filepath, "utf-8"));

  console.log("=".repeat(60));
  console.log("  Demo complete!");
  console.log("=".repeat(60));
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
