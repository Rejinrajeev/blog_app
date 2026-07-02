/**
 * Paginate a Mongoose query
 * @param {Object} model - Mongoose model
 * @param {Object} filter - Mongoose filter object
 * @param {Object} options - { page, limit, sort, populate, select }
 * @returns {Object} { data, pagination }
 */
const paginate = async (model, filter = {}, options = {}) => {
    const page = parseInt(options.page, 10) || 1;
    const limit = parseInt(options.limit, 10) || 10;
    const skip = (page - 1) * limit;
    const sort = options.sort || { createdAt: -1 };
    const select = options.select || '';
    const populate = options.populate || '';

    // Build query
    let query = model.find(filter).sort(sort).skip(skip).limit(limit);
    if (select) query = query.select(select);
    if (populate) query = query.populate(populate);

    // Execute query
    const data = await query.exec();

    // Count total documents (for pagination metadata)
    const total = await model.countDocuments(filter);

    // Calculate pagination info
    const totalPages = Math.ceil(total / limit);
    const hasNext = page < totalPages;
    const hasPrev = page > 1;

    return {
        data,
        pagination: {
            page,
            limit,
            total,
            totalPages,
            hasNext,
            hasPrev,
        },
    };
};

module.exports = paginate;