export class ResponseDataInventoryDto {
    result_count?: number;
    page_count?: number;
    page_nbr?: number;
    next_page?: null;
    previous_page?: null;
    results?: ResultInventoryDto[]
}

export class ResultInventoryDto {
    item_id__item_alternate_code?: string;
    batch_number_id__batch_nbr?: string;
    expiry_date?: string;
    invn_attr_id__invn_attr_a?: string;
    curr_qty?: string;
}