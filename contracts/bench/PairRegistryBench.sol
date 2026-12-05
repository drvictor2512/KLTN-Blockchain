// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice CHỈ DÙNG CHO BENCHMARK (scripts/benchmark-gas.ts), không triển khai.
/// Phương án đối chứng: ghi cả hai giá trị băm (phiên bản được ký và PDF hoàn tất)
/// trong cùng một giao dịch, không dùng Merkle Tree. Cấu trúc bản ghi và sự kiện
/// giữ giống ContractRegistry (thêm một trường bytes32) để so sánh công bằng.
contract PairRegistryBench {
    struct Pair {
        bytes32 sourceHash;
        bytes32 finalHash;
        uint256 timestamp;
        address executor;
    }

    uint256 private pairCount;

    mapping(uint256 => Pair) private pairs;

    event PairAnchored(
        uint256 indexed pairId,
        bytes32 indexed sourceHash,
        bytes32 finalHash,
        uint256 timestamp,
        address indexed executor
    );

    function anchorPair(bytes32 sourceHash, bytes32 finalHash) external {
        require(sourceHash != bytes32(0) && finalHash != bytes32(0), "Invalid hash");

        pairCount++;

        pairs[pairCount] = Pair({
            sourceHash: sourceHash,
            finalHash: finalHash,
            timestamp: block.timestamp,
            executor: msg.sender
        });

        emit PairAnchored(pairCount, sourceHash, finalHash, block.timestamp, msg.sender);
    }
}
