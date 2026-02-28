// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title PaymentRecorder
 * @notice Minimal on-chain record of off-chain payments.
 *         No token transfers. No balances. Just an immutable event log.
 */
contract PaymentRecorder {
    // ── Events ────────────────────────────────────────────────────────────────

    /**
     * @notice Emitted every time a payment is recorded.
     * @param paymentId  Off-chain UUID identifying the payment.
     * @param sender     Address of the paying party.
     * @param amount     Payment amount in wei (informational, no transfer occurs).
     * @param timestamp  Block timestamp at recording time.
     */
    event PaymentReceived(
        bytes32 indexed paymentId,
        address indexed sender,
        uint256 amount,
        uint256 timestamp
    );

    // ── State ─────────────────────────────────────────────────────────────────

    address public immutable owner;

    // paymentId → recorded (prevents duplicate on-chain records)
    mapping(bytes32 => bool) public recorded;

    // ── Errors ────────────────────────────────────────────────────────────────

    error AlreadyRecorded(bytes32 paymentId);
    error ZeroAmount();
    error ZeroAddress();

    // ── Constructor ───────────────────────────────────────────────────────────

    constructor() {
        owner = msg.sender;
    }

    // ── External ──────────────────────────────────────────────────────────────

    /**
     * @notice Record a payment on-chain.
     * @param paymentId  Off-chain UUID as bytes32 (see js helper below).
     * @param sender     Address of the paying party.
     * @param amount     Amount in wei.
     */
    function recordPayment(
        bytes32 paymentId,
        address sender,
        uint256 amount
    ) external {
        if (amount == 0) revert ZeroAmount();
        if (sender == address(0)) revert ZeroAddress();
        if (recorded[paymentId]) revert AlreadyRecorded(paymentId);

        recorded[paymentId] = true;

        emit PaymentReceived(paymentId, sender, amount, block.timestamp);
    }

    /**
     * @notice Check whether a payment has been recorded.
     */
    function isRecorded(bytes32 paymentId) external view returns (bool) {
        return recorded[paymentId];
    }
}
