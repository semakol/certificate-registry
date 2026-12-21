pragma solidity ^0.8.20;

contract CertificateRegistry {
    enum Status {
        Missing,
        Active,
        Revoked
    }

    struct Certificate {
        string course;
        bytes32 digest;
        uint64 issuedAt;
        uint64 revokedAt;
        Status status;
    }

    address public immutable issuer;
    mapping(string => Certificate) private records;

    event CertificateChanged(string serial, bytes32 indexed digest, Status status);

    constructor() {
        issuer = msg.sender;
    }

    modifier onlyIssuer() {
        require(msg.sender == issuer, "Only issuer");
        _;
    }

    function lookup(string calldata serial) external view returns (Certificate memory) {
        return records[serial];
    }

    function issue(string calldata serial, string calldata course, bytes32 digest) external onlyIssuer {
        bytes calldata code = bytes(serial);
        require(code.length >= 3 && code.length <= 32, "Invalid serial");
        for (uint256 i = 0; i < code.length; i++) {
            bytes1 ch = code[i];
            bool separator = ch == "-" && i > 0 && i + 1 < code.length && code[i - 1] != "-";
            require(separator || (ch >= "0" && ch <= "9") || (ch >= "A" && ch <= "Z"), "Invalid serial");
        }
        bytes calldata title = bytes(course);
        require(title.length > 0 && title.length <= 160, "Invalid course");
        require(title[0] > 0x20 && title[title.length - 1] > 0x20, "Invalid course");
        require(digest != bytes32(0), "Empty digest");
        require(records[serial].status == Status.Missing, "Serial already used");
        records[serial] = Certificate(course, digest, uint64(block.timestamp), 0, Status.Active);
        emit CertificateChanged(serial, digest, Status.Active);
    }

    function revoke(string calldata serial) external onlyIssuer {
        Certificate storage record = records[serial];
        require(record.status == Status.Active, "Certificate not active");
        record.status = Status.Revoked;
        record.revokedAt = uint64(block.timestamp);
        emit CertificateChanged(serial, record.digest, Status.Revoked);
    }
}
