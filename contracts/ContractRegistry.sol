// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract ContractRegistry {
    struct Batch {
        bytes32 merkleRoot;
        uint256 timestamp;
        address executor;
    }

    uint256 private batchCount;

    mapping(uint256 => Batch) private batches;

    event BatchAnchored(
        uint256 indexed batchId,
        bytes32 indexed merkleRoot,
        uint256 timestamp,
        address indexed executor
    );

    function anchorBatch(bytes32 merkleRoot) external {
        require(merkleRoot != bytes32(0), "Invalid Merkle Root");

        batchCount++;

        batches[batchCount] = Batch({
            merkleRoot: merkleRoot,
            timestamp: block.timestamp,
            executor: msg.sender
        });

        emit BatchAnchored(batchCount, merkleRoot, block.timestamp, msg.sender);
    }

    function getBatch(
        uint256 batchId
    )
        external
        view
        returns (bytes32 merkleRoot, uint256 timestamp, address executor)
    {
        require(batchId > 0 && batchId <= batchCount, "Batch not found");

        Batch memory batch = batches[batchId];

        return (batch.merkleRoot, batch.timestamp, batch.executor);
    }

    function getBatchCount() external view returns (uint256) {
        return batchCount;
    }
}
