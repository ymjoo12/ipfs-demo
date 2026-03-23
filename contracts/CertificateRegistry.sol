// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title CertificateRegistry - Minimal on-chain certificate registry backed by IPFS
/// @notice Issuer issues certificates stored on IPFS; anyone can verify them on-chain.
contract CertificateRegistry {
    struct Certificate {
        address issuer;
        address recipient;
        string ipfsCid;
        uint256 issuedAt;
        bool revoked;
    }

    // certId (sequential) => Certificate
    mapping(uint256 => Certificate) public certs;
    // ipfsCid => certId (for CID-based lookup)
    mapping(string => uint256) public cidToId;
    uint256 public nextId = 1;

    // Addresses authorized to issue certificates
    mapping(address => bool) public issuers;
    address public owner;

    event CertIssued(uint256 indexed id, address indexed issuer, address indexed recipient, string ipfsCid);
    event CertRevoked(uint256 indexed id);
    event IssuerAdded(address indexed issuer);
    event IssuerRemoved(address indexed issuer);

    modifier onlyOwner() {
        require(msg.sender == owner, "not owner");
        _;
    }

    modifier onlyIssuer() {
        require(issuers[msg.sender], "not issuer");
        _;
    }

    constructor() {
        owner = msg.sender;
        issuers[msg.sender] = true;
    }

    function addIssuer(address _issuer) external onlyOwner {
        issuers[_issuer] = true;
        emit IssuerAdded(_issuer);
    }

    function removeIssuer(address _issuer) external onlyOwner {
        issuers[_issuer] = false;
        emit IssuerRemoved(_issuer);
    }

    /// @notice Issue a certificate. The actual certificate data lives on IPFS.
    /// @param _recipient Wallet address of the certificate holder
    /// @param _ipfsCid IPFS CID pointing to the certificate JSON
    function issue(address _recipient, string calldata _ipfsCid) external onlyIssuer returns (uint256) {
        require(bytes(_ipfsCid).length > 0, "empty cid");
        require(cidToId[_ipfsCid] == 0, "cid already registered");

        uint256 id = nextId++;
        certs[id] = Certificate({
            issuer: msg.sender,
            recipient: _recipient,
            ipfsCid: _ipfsCid,
            issuedAt: block.timestamp,
            revoked: false
        });
        cidToId[_ipfsCid] = id;

        emit CertIssued(id, msg.sender, _recipient, _ipfsCid);
        return id;
    }

    /// @notice Revoke a certificate (only the original issuer can revoke)
    function revoke(uint256 _id) external {
        Certificate storage c = certs[_id];
        require(c.issuer == msg.sender, "not the issuer");
        require(!c.revoked, "already revoked");
        c.revoked = true;
        emit CertRevoked(_id);
    }

    /// @notice Verify a certificate by ID
    function verify(uint256 _id) external view returns (
        bool valid,
        address issuer,
        address recipient,
        string memory ipfsCid,
        uint256 issuedAt
    ) {
        Certificate storage c = certs[_id];
        require(c.issuedAt > 0, "not found");
        return (!c.revoked, c.issuer, c.recipient, c.ipfsCid, c.issuedAt);
    }

    /// @notice Verify a certificate by IPFS CID
    function verifyByCid(string calldata _ipfsCid) external view returns (
        bool valid,
        uint256 id,
        address issuer,
        address recipient,
        uint256 issuedAt
    ) {
        uint256 _id = cidToId[_ipfsCid];
        require(_id > 0, "not found");
        Certificate storage c = certs[_id];
        return (!c.revoked, _id, c.issuer, c.recipient, c.issuedAt);
    }
}
