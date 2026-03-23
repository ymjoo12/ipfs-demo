const hre = require("hardhat");

// -------------------------------------------------------------------
// Usage:
//   CERT_ID=1 CONTRACT=0x... npx hardhat run scripts/verify.js
//   or
//   CID=bafylocal_... CONTRACT=0x... npx hardhat run scripts/verify.js
// -------------------------------------------------------------------

async function main() {
  const contractAddr = process.env.CONTRACT;
  if (!contractAddr) {
    console.error("Set CONTRACT=0x... env var");
    process.exitCode = 1;
    return;
  }

  const registry = await hre.ethers.getContractAt("CertificateRegistry", contractAddr);

  const certId = process.env.CERT_ID;
  const cid = process.env.CID;

  if (certId) {
    const result = await registry.verify(certId);
    printResult(certId, result);
  } else if (cid) {
    const result = await registry.verifyByCid(cid);
    console.log(`\n--- Certificate Verification (by CID) ---`);
    console.log(`Valid:     ${result.valid}`);
    console.log(`Cert ID:  ${result.id}`);
    console.log(`Issuer:   ${result.issuer}`);
    console.log(`Recipient: ${result.recipient}`);
    console.log(`Issued:   ${new Date(Number(result.issuedAt) * 1000).toISOString()}`);
    console.log(`IPFS URL: https://ipfs.io/ipfs/${cid}`);
  } else {
    console.error("Set either CERT_ID=1 or CID=bafy... env var");
    process.exitCode = 1;
  }
}

function printResult(id, result) {
  console.log(`\n--- Certificate Verification (ID: ${id}) ---`);
  console.log(`Valid:     ${result.valid}`);
  console.log(`Issuer:   ${result.issuer}`);
  console.log(`Recipient: ${result.recipient}`);
  console.log(`CID:      ${result.ipfsCid}`);
  console.log(`Issued:   ${new Date(Number(result.issuedAt) * 1000).toISOString()}`);
  console.log(`IPFS URL: https://ipfs.io/ipfs/${result.ipfsCid}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
