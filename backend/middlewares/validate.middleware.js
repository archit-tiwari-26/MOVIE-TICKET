const { validationResult } = require("express-validator");

/**
 * @middleware validate
 *
 * Reads express-validator errors accumulated by the preceding body()
 * validators. If errors exist, creates a 422 error with a structured
 * `errors` array and passes it to the global error handler.
 *
 * Must be placed AFTER all body() validators and BEFORE the controller:
 *
 * @example
 *   router.post("/signup", [
 *     body("email").isEmail().withMessage("Valid email required"),
 *     body("password").isLength({ min: 8 }).withMessage("Min 8 chars"),
 *     validate,          // ← reads errors, short-circuits here if any
 *     authController.register,
 *   ]);
 *
 * Error response shape:
 *   {
 *     success: false,
 *     message: "Validation failed",
 *     errors: [{ field: "email", message: "Valid email required" }]
 *   }
 */
const validate = (req, res, next) => {
  const result = validationResult(req);

  if (!result.isEmpty()) {
    const errors = result.array().map((err) => ({
      field:   err.path,
      message: err.msg,
    }));

    // Attach to a plain Error so our errorHandler can read err.errors
    const error    = new Error("Validation failed");
    error.status   = 422;
    error.errors   = errors;

    return next(error);
  }

  next();
};

module.exports = { validate };
