use anchor_lang::prelude::*;

#[error_code]
pub enum ErrorCode {
    #[msg("Unauthorized: Only the deployer can initialize")]
    UnauthorizedInit,
    #[msg("Unauthorized: No fields provided to update")]
    NoFieldsToUpdate,
    #[msg("This listing is not active")]
    ListingNotActive,
    #[msg("Invalid seller for this listing")]
    InvalidSeller,
    #[msg("Invalid escrow mint")]
    InvalidEscrowMint,
    #[msg("Invalid token mint")]
    InvalidMint,
}