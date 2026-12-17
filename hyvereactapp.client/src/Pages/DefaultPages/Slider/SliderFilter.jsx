import { TextField, Button, FormControl, Autocomplete } from '@mui/material';

const SliderFilter = ({ filterData, setFilterData, auxData, onApply, onClear, onClose }) => (
    <div className="row mb-3">
        <div className="mt-3 col-sm-12 col-md-12 col-lg-12">
            <TextField
                fullWidth
                label="Search by Name"
                value={filterData.search}
                onChange={(e) => setFilterData({ ...filterData, search: e.target.value })}
            />
        </div>

        <div className="mt-4 col-12 d-flex justify-content-end gap-2">
            <Button
                variant="contained"
                fullWidth
                color="error"
                onClick={() => {
                    onClear();
                    onClose();
                }}
            >
                Clear
            </Button>

            <Button
                fullWidth
                variant="contained"
                onClick={() => {
                    onApply();
                    onClose();
                }}>
                Apply
            </Button>
        </div>

    </div>
);

export default SliderFilter;