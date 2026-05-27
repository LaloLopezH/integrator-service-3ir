export class ResponseDataBatchNumberDto {
    result_count?: number;
    page_count?: number;
    page_nbr?: number;
    next_page?: null;
    previous_page?: null;
    results?: ResultBatchNumberDto[]
}

export class ResultBatchNumberDto {
    item_id__item_alternate_code?: string;
    batch_nbr?: string;
    expiry_date?: string;
}